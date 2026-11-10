import { BadRequestException, HttpException, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AccountExistsError, AccountProvisioner } from '../auth/account-provisioner.js';
import { ThesisTutor } from '../theses/thesis-tutor.entity.js';
import { THESIS_MODALITIES, type ThesisModality } from '../theses/thesis.constants.js';
import { ThesesService } from '../theses/theses.service.js';
import { User } from '../users/user.entity.js';
import type { ImportStudentRowDto, ImportStudentsDto } from './dto/import-students.dto.js';
import { studentEmailLocal } from './student-email.js';

/** La contraseña provisional es el carnet seguido de este texto; deben cambiarla al ingresar. */
export const PASSWORD_SUFFIX = 'sisINF';

const STUDENT_CODE = /^\d{4}-\d{5}$/;
const CARNET = /^[0-9A-Za-z-]{5,20}$/;

const squash = (text: string | undefined) => (text ?? '').trim().replace(/\s+/g, ' ');

/** Minúsculas, sin tildes y con espacios simples, para reconocer la modalidad escrita a mano. */
const key = (text: string) =>
  text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

/** Acepta el identificador («trabajo_investigacion») y el nombre que se ve en pantalla («Trabajo de investigación»). */
const MODALITY_BY_KEY: Record<string, ThesisModality> = {
  ...Object.fromEntries(THESIS_MODALITIES.map((m) => [key(m), m])),
  'trabajo de investigacion': 'trabajo_investigacion',
};

export type ImportRowStatus = 'valid' | 'invalid' | 'created' | 'partial' | 'failed';

export interface ImportRowResult {
  /** Número de fila en el archivo, contando desde 1 sin el encabezado. */
  row: number;
  name: string;
  email: string;
  carnet: string;
  studentCode: string | null;
  thesisTitle: string | null;
  advisor: { id: string; name: string } | null;
  /** El correo ya existía con ese «nombre.apellido» y se le añadió un número. */
  emailAdjusted: boolean;
  status: ImportRowStatus;
  errors: string[];
}

const messageOf = (error: unknown) =>
  error instanceof HttpException ? error.message : 'Error inesperado, inténtalo de nuevo';

@Injectable()
export class ImportsService {
  private readonly logger = new Logger(ImportsService.name);

  constructor(
    @InjectRepository(User) private readonly users: Repository<User>,
    @InjectRepository(ThesisTutor) private readonly tutors: Repository<ThesisTutor>,
    private readonly theses: ThesesService,
    private readonly accounts: AccountProvisioner,
    private readonly config: ConfigService,
  ) {}

  async importStudents(dto: ImportStudentsDto) {
    const dryRun = dto.dryRun !== false;
    const results = await this.validate(dto);

    if (!dryRun) {
      for (const result of results) {
        if (result.status === 'valid') await this.create(result, dto);
      }
    }
    return { dryRun, summary: this.summarize(results), rows: results };
  }

  private summarize(rows: ImportRowResult[]) {
    const count = (status: ImportRowStatus) => rows.filter((r) => r.status === status).length;
    return {
      total: rows.length,
      valid: count('valid'),
      invalid: count('invalid'),
      created: count('created'),
      partial: count('partial'),
      failed: count('failed'),
    };
  }

  // ── Validación ───────────────────────────────────────────────

  private async validate(dto: ImportStudentsDto): Promise<ImportRowResult[]> {
    const domain = this.config.get<string>('INSTITUTIONAL_EMAIL_DOMAIN')!;
    const capacity = this.config.get<number>('ADVISOR_CAPACITY')!;

    const existing = await this.users.find({ select: { email: true, studentCode: true } });
    const takenEmails = new Set(existing.map((u) => u.email));
    const takenCodes = new Set(existing.flatMap((u) => (u.studentCode ? [u.studentCode] : [])));

    const advisorRows = await this.users.find({
      where: { role: 'docente', active: true },
      select: { id: true, email: true, name: true },
    });
    const advisors = new Map(advisorRows.map((a) => [a.email, a]));
    const loads = await this.tutors
      .createQueryBuilder('tt')
      .select('tt.tutorId', 'tutorId')
      .addSelect('count(*)::int', 'n')
      .where(`tt.role = 'asesor'`)
      .groupBy('tt.tutorId')
      .getRawMany<{ tutorId: string; n: number }>();
    const projected = new Map(loads.map((l) => [l.tutorId, l.n]));

    let defaultAdvisor: User | undefined;
    if (dto.defaultAdvisorId) {
      defaultAdvisor = advisorRows.find((a) => a.id === dto.defaultAdvisorId) as User | undefined;
      if (!defaultAdvisor) throw new BadRequestException('El asesor elegido no es un docente activo');
    }

    const seenCarnets = new Map<string, number>();
    const seenCodes = new Map<string, number>();

    return dto.rows.map((raw, index): ImportRowResult => {
      const row = index + 1;
      const errors: string[] = [];
      const nombres = squash(raw.nombres);
      const apellidos = squash(raw.apellidos);
      const carnet = squash(raw.carnet).replace(/\s/g, '');

      if (nombres.length < 2) errors.push('Falta el nombre');
      if (apellidos.length < 2) errors.push('Falta el apellido');

      if (!CARNET.test(carnet)) errors.push('Carnet inválido (de 5 a 20 letras, números o guion)');
      else {
        const first = seenCarnets.get(carnet.toLowerCase());
        if (first) errors.push(`Carnet repetido (ya está en la fila ${first})`);
        else seenCarnets.set(carnet.toLowerCase(), row);
      }

      const studentCode = squash(raw.codigo) || null;
      if (studentCode) {
        if (!STUDENT_CODE.test(studentCode)) errors.push('El código debe tener el formato AAAA-NNNNN');
        else if (takenCodes.has(studentCode)) errors.push('Ese código universitario ya está asignado');
        else if (seenCodes.has(studentCode)) errors.push(`Código repetido (ya está en la fila ${seenCodes.get(studentCode)})`);
        else seenCodes.set(studentCode, row);
      }

      // Correo: nombre.apellido, con un número si ya existe otro igual.
      let email = '';
      let emailAdjusted = false;
      const local = studentEmailLocal(nombres, apellidos);
      if (local) {
        email = `${local}@${domain}`;
        for (let n = 2; takenEmails.has(email); n++) {
          email = `${local}${n}@${domain}`;
          emailAdjusted = true;
        }
      } else if (nombres.length >= 2 && apellidos.length >= 2) {
        errors.push('No se pudo formar el correo con ese nombre y apellido (usa letras)');
      }

      // Tesis (opcional) y asesor.
      const title = squash(raw.titulo) || null;
      const asesorEmail = squash(raw.asesor).toLowerCase();
      let thesisTitle: string | null = null;
      let advisor: { id: string; name: string } | null = null;

      if (title) {
        thesisTitle = title;
        if (title.length < 5 || title.length > 500) errors.push('El título debe tener entre 5 y 500 caracteres');
        const line = squash(raw.linea);
        if (line.length < 2 || line.length > 120) errors.push('Indica la línea de investigación');
        const modality = squash(raw.modalidad);
        if (modality && !MODALITY_BY_KEY[key(modality)]) {
          errors.push('Modalidad no válida (tesis, trabajo de investigación o suficiencia profesional)');
        }

        const chosen = asesorEmail ? advisors.get(asesorEmail) : defaultAdvisor;
        if (asesorEmail && !chosen) errors.push(`El asesor ${asesorEmail} no es un docente activo`);
        if (chosen) {
          advisor = { id: chosen.id, name: chosen.name };
          if ((projected.get(chosen.id) ?? 0) >= capacity) {
            errors.push(`${chosen.name} ya alcanzó el máximo de ${capacity} tesis`);
          }
        }
      } else if (asesorEmail) {
        errors.push('Para asignar un asesor indica también el título de la tesis');
      }

      if (!errors.length) {
        takenEmails.add(email);
        if (advisor) projected.set(advisor.id, (projected.get(advisor.id) ?? 0) + 1);
      }

      return {
        row,
        name: `${nombres} ${apellidos}`.trim(),
        email,
        carnet,
        studentCode,
        thesisTitle,
        advisor,
        emailAdjusted,
        status: errors.length ? 'invalid' : 'valid',
        errors,
      };
    });
  }

  // ── Creación ─────────────────────────────────────────────────

  /** Crea la cuenta de Firebase, el usuario y (si hay título) la tesis. Un fallo no detiene a las demás filas. */
  private async create(result: ImportRowResult, dto: ImportStudentsDto) {
    const source: ImportStudentRowDto = dto.rows[result.row - 1];
    let uid: string | null = null;
    let user: User;

    try {
      uid = await this.accounts.createAccount({
        email: result.email,
        password: `${result.carnet}${PASSWORD_SUFFIX}`,
        name: result.name,
      });
      user = await this.users.save(
        this.users.create({
          firebaseUid: uid,
          email: result.email,
          name: result.name,
          role: 'universitario',
          studentCode: result.studentCode,
          area: null,
          lastAccessAt: null,
          mustChangePassword: true,
        }),
      );
    } catch (error) {
      if (uid) await this.accounts.deleteAccount(uid).catch(() => undefined);
      result.status = 'failed';
      result.errors.push(
        error instanceof AccountExistsError
          ? 'Ya existe una cuenta de Firebase con ese correo'
          : `No se pudo crear la cuenta: ${messageOf(error)}`,
      );
      if (!(error instanceof AccountExistsError) && !(error instanceof HttpException)) {
        this.logger.error(`Fila ${result.row}: ${(error as Error).message}`);
      }
      return;
    }

    if (!result.thesisTitle) {
      result.status = 'created';
      return;
    }

    try {
      await this.theses.create({
        studentId: user.id,
        title: result.thesisTitle,
        line: squash(source.linea),
        modality: MODALITY_BY_KEY[key(squash(source.modalidad))] ?? 'tesis',
        period: dto.period,
        tutors: result.advisor ? [{ tutorId: result.advisor.id, role: 'asesor' }] : [],
      });
      result.status = 'created';
    } catch (error) {
      result.status = 'partial';
      result.errors.push(`Usuario creado, pero no se pudo registrar la tesis: ${messageOf(error)}`);
    }
  }
}
