import { Repository } from 'typeorm';
import type { AppConfig } from '../../config/env.js';
import { AccountExistsError, type AccountProvisioner } from '../../core/auth/account-provisioner.js';
import { AppError, BadRequestError } from '../../core/http/errors.js';
import { logger } from '../../core/logger.js';
import { studentEmailLocal } from '../../imports/student-email.js';
import { MODALIDADES_TESIS, type ModalidadTesis } from '../../theses/thesis.constants.js';
import type { TesisTutor } from '../../theses/thesis-tutor.entity.js';
import type { User } from '../../users/user.entity.js';
import type { FilaImportacionDto, ImportarEstudiantesDto } from './dto/importar-estudiantes.dto.js';
import type { TesisService } from '../tesis/tesis.service.js';

/** La contraseña provisional es el carnet seguido de este texto; deben cambiarla al ingresar. */
export const SUFIJO_PASSWORD = 'sisINF';

const CODIGO_ESTUDIANTE = /^\d{4}-\d{5}$/;
const CARNET = /^[0-9A-Za-z-]{5,20}$/;

const compactar = (texto: string | undefined) => (texto ?? '').trim().replace(/\s+/g, ' ');

/** Minúsculas, sin tildes y con espacios simples, para reconocer la modalidad escrita a mano. */
const clave = (texto: string) =>
  texto
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

/** Acepta el identificador («trabajo_investigacion») y el nombre que se ve en pantalla («Trabajo de investigación»). */
const MODALIDAD_POR_CLAVE: Record<string, ModalidadTesis> = {
  ...Object.fromEntries(MODALIDADES_TESIS.map((m) => [clave(m), m])),
  'trabajo de investigacion': 'trabajo_investigacion',
};

export type EstadoFilaImportacion = 'valid' | 'invalid' | 'created' | 'partial' | 'failed';

export interface ResultadoFilaImportacion {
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
  status: EstadoFilaImportacion;
  errors: string[];
}

const mensajeDe = (error: unknown) =>
  error instanceof AppError ? error.message : 'Error inesperado, inténtalo de nuevo';

/** Alta masiva de estudiantes: cuenta de Firebase, usuario y tesis opcional. */
export class ImportacionesService {
  constructor(
    private readonly usuarios: Repository<User>,
    private readonly tutores: Repository<TesisTutor>,
    private readonly tesis: TesisService,
    private readonly cuentas: AccountProvisioner,
    private readonly config: AppConfig,
  ) {}

  async importarEstudiantes(dto: ImportarEstudiantesDto) {
    const dryRun = dto.dryRun !== false;
    const resultados = await this.validar(dto);

    if (!dryRun) {
      for (const resultado of resultados) {
        if (resultado.status === 'valid') await this.crear(resultado, dto);
      }
    }
    return { dryRun, summary: this.resumir(resultados), rows: resultados };
  }

  private resumir(filas: ResultadoFilaImportacion[]) {
    const contar = (estado: EstadoFilaImportacion) => filas.filter((f) => f.status === estado).length;
    return {
      total: filas.length,
      valid: contar('valid'),
      invalid: contar('invalid'),
      created: contar('created'),
      partial: contar('partial'),
      failed: contar('failed'),
    };
  }

  // ── Validación ───────────────────────────────────────────────

  private async validar(dto: ImportarEstudiantesDto): Promise<ResultadoFilaImportacion[]> {
    const dominio = this.config.INSTITUTIONAL_EMAIL_DOMAIN;
    const capacidad = this.config.ADVISOR_CAPACITY;

    const existentes = await this.usuarios.find({ select: { email: true, studentCode: true } });
    const correosOcupados = new Set(existentes.map((u) => u.email));
    const codigosOcupados = new Set(existentes.flatMap((u) => (u.studentCode ? [u.studentCode] : [])));

    const filasAsesores = await this.usuarios.find({
      where: { role: 'docente', active: true },
      select: { id: true, email: true, name: true },
    });
    const asesores = new Map(filasAsesores.map((a) => [a.email, a]));
    const cargas = await this.tutores
      .createQueryBuilder('tt')
      .select('tt.tutorId', 'tutorId')
      .addSelect('count(*)::int', 'n')
      .where(`tt.rol = 'asesor'`)
      .groupBy('tt.tutorId')
      .getRawMany<{ tutorId: string; n: number }>();
    const proyectada = new Map(cargas.map((c) => [c.tutorId, c.n]));

    let asesorPorDefecto: User | undefined;
    if (dto.defaultAdvisorId) {
      asesorPorDefecto = filasAsesores.find((a) => a.id === dto.defaultAdvisorId) as User | undefined;
      if (!asesorPorDefecto) throw new BadRequestError('El asesor elegido no es un docente activo');
    }

    const carnetsVistos = new Map<string, number>();
    const codigosVistos = new Map<string, number>();

    return dto.rows.map((fila, indice): ResultadoFilaImportacion => {
      const row = indice + 1;
      const errors: string[] = [];
      const nombres = compactar(fila.nombres);
      const apellidos = compactar(fila.apellidos);
      const carnet = compactar(fila.carnet).replace(/\s/g, '');

      if (nombres.length < 2) errors.push('Falta el nombre');
      if (apellidos.length < 2) errors.push('Falta el apellido');

      if (!CARNET.test(carnet)) errors.push('Carnet inválido (de 5 a 20 letras, números o guion)');
      else {
        const primero = carnetsVistos.get(carnet.toLowerCase());
        if (primero) errors.push(`Carnet repetido (ya está en la fila ${primero})`);
        else carnetsVistos.set(carnet.toLowerCase(), row);
      }

      const studentCode = compactar(fila.codigo) || null;
      if (studentCode) {
        if (!CODIGO_ESTUDIANTE.test(studentCode)) errors.push('El código debe tener el formato AAAA-NNNNN');
        else if (codigosOcupados.has(studentCode)) errors.push('Ese código universitario ya está asignado');
        else if (codigosVistos.has(studentCode)) errors.push(`Código repetido (ya está en la fila ${codigosVistos.get(studentCode)})`);
        else codigosVistos.set(studentCode, row);
      }

      // Correo: nombre.apellido, con un número si ya existe otro igual.
      let email = '';
      let emailAdjusted = false;
      const local = studentEmailLocal(nombres, apellidos);
      if (local) {
        email = `${local}@${dominio}`;
        for (let n = 2; correosOcupados.has(email); n++) {
          email = `${local}${n}@${dominio}`;
          emailAdjusted = true;
        }
      } else if (nombres.length >= 2 && apellidos.length >= 2) {
        errors.push('No se pudo formar el correo con ese nombre y apellido (usa letras)');
      }

      // Tesis (opcional) y asesor.
      const titulo = compactar(fila.titulo) || null;
      const correoAsesor = compactar(fila.asesor).toLowerCase();
      let thesisTitle: string | null = null;
      let advisor: { id: string; name: string } | null = null;

      if (titulo) {
        thesisTitle = titulo;
        if (titulo.length < 5 || titulo.length > 500) errors.push('El título debe tener entre 5 y 500 caracteres');
        const linea = compactar(fila.linea);
        if (linea.length < 2 || linea.length > 120) errors.push('Indica la línea de investigación');
        const modalidad = compactar(fila.modalidad);
        if (modalidad && !MODALIDAD_POR_CLAVE[clave(modalidad)]) {
          errors.push('Modalidad no válida (tesis, trabajo de investigación o suficiencia profesional)');
        }

        const elegido = correoAsesor ? asesores.get(correoAsesor) : asesorPorDefecto;
        if (correoAsesor && !elegido) errors.push(`El asesor ${correoAsesor} no es un docente activo`);
        if (elegido) {
          advisor = { id: elegido.id, name: elegido.name };
          if ((proyectada.get(elegido.id) ?? 0) >= capacidad) {
            errors.push(`${elegido.name} ya alcanzó el máximo de ${capacidad} tesis`);
          }
        }
      } else if (correoAsesor) {
        errors.push('Para asignar un asesor indica también el título de la tesis');
      }

      if (!errors.length) {
        correosOcupados.add(email);
        if (advisor) proyectada.set(advisor.id, (proyectada.get(advisor.id) ?? 0) + 1);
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
  private async crear(resultado: ResultadoFilaImportacion, dto: ImportarEstudiantesDto) {
    const fila: FilaImportacionDto = dto.rows[resultado.row - 1];
    let uid: string | null = null;
    let usuario: User;

    try {
      uid = await this.cuentas.createAccount({
        email: resultado.email,
        password: `${resultado.carnet}${SUFIJO_PASSWORD}`,
        name: resultado.name,
      });
      usuario = await this.usuarios.save(
        this.usuarios.create({
          firebaseUid: uid,
          email: resultado.email,
          name: resultado.name,
          role: 'universitario',
          studentCode: resultado.studentCode,
          area: null,
          lastAccessAt: null,
          mustChangePassword: true,
        }),
      );
    } catch (error) {
      if (uid) await this.cuentas.deleteAccount(uid).catch(() => undefined);
      resultado.status = 'failed';
      resultado.errors.push(
        error instanceof AccountExistsError
          ? 'Ya existe una cuenta de Firebase con ese correo'
          : `No se pudo crear la cuenta: ${mensajeDe(error)}`,
      );
      if (!(error instanceof AccountExistsError) && !(error instanceof AppError)) {
        logger.error(`Fila ${resultado.row}: ${(error as Error).message}`);
      }
      return;
    }

    if (!resultado.thesisTitle) {
      resultado.status = 'created';
      return;
    }

    try {
      await this.tesis.crear({
        estudianteId: usuario.id,
        titulo: resultado.thesisTitle,
        linea: compactar(fila.linea),
        modalidad: MODALIDAD_POR_CLAVE[clave(compactar(fila.modalidad))] ?? 'tesis',
        periodo: dto.period,
        tutores: resultado.advisor ? [{ tutorId: resultado.advisor.id, rol: 'asesor' }] : [],
      });
      resultado.status = 'created';
    } catch (error) {
      resultado.status = 'partial';
      resultado.errors.push(`Usuario creado, pero no se pudo registrar la tesis: ${mensajeDe(error)}`);
    }
  }
}
