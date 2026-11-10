import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { ConfigService } from '@nestjs/config';
import { DataSource, EntityManager, Repository } from 'typeorm';
import { User } from '../users/user.entity.js';
import type { CreateThesisDto, ListThesesQuery, TutorAssignmentDto, UpdateThesisDto } from './dto/thesis.dto.js';
import {
  ASESOR_STATUSES,
  JURY_ROLES,
  POST_JURY_STATUSES,
  TUTOR_ROLES,
  type TutorRole,
} from './thesis.constants.js';
import { ThesisTutor } from './thesis-tutor.entity.js';
import { Thesis } from './thesis.entity.js';

const POSTGRES_UNIQUE_VIOLATION = '23505';
const isUniqueViolation = (error: unknown) => (error as { code?: string }).code === POSTGRES_UNIQUE_VIOLATION;

export const RELATIONS = {
  student: true,
  tutors: { tutor: true },
  jury: { juror: true },
  reports: true,
} as const;

/** Lo que la API expone de una tesis (sin datos internos de la base). */
export function toView(t: Thesis) {
  const orden = (r: TutorRole) => TUTOR_ROLES.indexOf(r);
  const latest = [...t.reports].sort((a, b) => b.version - a.version)[0];
  return {
    id: t.id,
    code: t.code,
    title: t.title,
    line: t.line,
    modality: t.modality,
    status: t.status,
    period: t.period,
    createdAt: t.createdAt,
    updatedAt: t.updatedAt,
    /** Última versión del informe final, o `null` si el estudiante aún no sube ninguna. */
    report: latest
      ? { id: latest.id, version: latest.version, originalName: latest.originalName, submittedAt: latest.createdAt }
      : null,
    student: {
      id: t.student.id,
      name: t.student.name,
      email: t.student.email,
      studentCode: t.student.studentCode,
    },
    tutors: [...t.tutors]
      .sort((a, b) => orden(a.role) - orden(b.role))
      .map((x) => ({
        id: x.tutor.id,
        name: x.tutor.name,
        email: x.tutor.email,
        area: x.tutor.area,
        role: x.role,
      })),
    jury: [...t.jury]
      .sort((a, b) => JURY_ROLES.indexOf(a.role) - JURY_ROLES.indexOf(b.role))
      .map((x) => ({
        id: x.juror.id,
        name: x.juror.name,
        email: x.juror.email,
        area: x.juror.area,
        role: x.role,
      })),
  };
}

@Injectable()
export class ThesesService {
  constructor(
    @InjectRepository(Thesis) private readonly theses: Repository<Thesis>,
    @InjectRepository(ThesisTutor) private readonly tutors: Repository<ThesisTutor>,
    @InjectRepository(User) private readonly users: Repository<User>,
    private readonly db: DataSource,
    private readonly config: ConfigService,
  ) {}

  // ── Lectura ──────────────────────────────────────────────────

  /** Lista paginada, limitada a lo que el usuario puede ver según su rol. */
  async list(user: User, query: ListThesesQuery) {
    const qb = this.theses
      .createQueryBuilder('t')
      .innerJoinAndSelect('t.student', 's')
      .leftJoinAndSelect('t.tutors', 'tt')
      .leftJoinAndSelect('tt.tutor', 'tu')
      .leftJoinAndSelect('t.jury', 'jm')
      .leftJoinAndSelect('jm.juror', 'ju')
      .leftJoinAndSelect('t.reports', 'rp');

    // Un docente ve las tesis que asesora y también aquellas donde fue designado jurado.
    const asJuror = 't.id IN (SELECT thesis_id FROM jury_members WHERE juror_id = :uid)';
    if (user.role === 'universitario') qb.andWhere('t.studentId = :uid', { uid: user.id });
    else if (user.role === 'docente') {
      qb.andWhere(`(t.id IN (SELECT thesis_id FROM thesis_tutors WHERE tutor_id = :uid) OR ${asJuror})`, {
        uid: user.id,
      });
    } else if (user.role === 'jurado') qb.andWhere(asJuror, { uid: user.id });
    else if (user.role !== 'administrador') qb.andWhere('1 = 0');

    const hasAdvisor = `EXISTS (SELECT 1 FROM thesis_tutors x WHERE x.thesis_id = t.id AND x.role = 'asesor')`;
    if (query.withoutAdvisor !== undefined) {
      qb.andWhere(query.withoutAdvisor ? `NOT ${hasAdvisor}` : hasAdvisor);
    }
    const hasJury = 'EXISTS (SELECT 1 FROM jury_members x WHERE x.thesis_id = t.id)';
    if (query.withoutJury !== undefined) qb.andWhere(query.withoutJury ? `NOT ${hasJury}` : hasJury);

    if (query.status) qb.andWhere('t.status = :status', { status: query.status });
    if (query.q) {
      const like = `%${query.q.replace(/[\\%_]/g, '\\$&')}%`;
      qb.andWhere('(t.title ILIKE :like OR t.code ILIKE :like OR s.name ILIKE :like)', { like });
    }

    const [rows, total] = await qb
      .orderBy('t.createdAt', 'DESC')
      .skip((query.page - 1) * query.limit)
      .take(query.limit)
      .getManyAndCount();

    return { data: rows.map(toView), total, page: query.page, limit: query.limit };
  }

  async mine(user: User) {
    const thesis = await this.theses.findOne({ where: { studentId: user.id }, relations: RELATIONS });
    if (!thesis) throw new NotFoundException('Aún no tienes una tesis registrada');
    return toView(thesis);
  }

  async get(user: User, id: string) {
    const thesis = await this.load(id);
    this.assertCanView(user, thesis);
    return toView(thesis);
  }

  /** Carga la tesis comprobando que el usuario tiene acceso a ella (404 si no existe, 403 si no es suya). */
  async access(user: User, id: string): Promise<Thesis> {
    const thesis = await this.load(id);
    this.assertCanView(user, thesis);
    return thesis;
  }

  private async load(id: string) {
    const thesis = await this.theses.findOne({ where: { id }, relations: RELATIONS });
    if (!thesis) throw new NotFoundException('Tesis no encontrada');
    return thesis;
  }

  private assertCanView(user: User, thesis: Thesis) {
    const allowed =
      user.role === 'administrador' ||
      (user.role === 'universitario' && thesis.studentId === user.id) ||
      (['docente', 'jurado'].includes(user.role) && thesis.jury.some((j) => j.jurorId === user.id)) ||
      (user.role === 'docente' && thesis.tutors.some((t) => t.tutorId === user.id));
    if (!allowed) throw new ForbiddenException('No tienes acceso a esta tesis');
  }

  // ── Escritura ────────────────────────────────────────────────

  async create(dto: CreateThesisDto) {
    const student = await this.users.findOneBy({ id: dto.studentId });
    if (!student || student.role !== 'universitario') {
      throw new BadRequestException('El estudiante no existe o no tiene rol universitario');
    }
    if (await this.theses.existsBy({ studentId: student.id })) {
      throw new ConflictException('Este estudiante ya tiene una tesis registrada');
    }

    const assignments = dto.tutors ?? [];
    await this.assertValidAssignments(assignments);

    try {
      const id = await this.db.transaction(async (tx) => {
        const [{ n }] = await tx.query<{ n: string }[]>(`SELECT nextval('thesis_code_seq') AS n`);
        const thesis = tx.create(Thesis, {
          code: `EXP-${new Date().getFullYear()}-${n.padStart(4, '0')}`,
          title: dto.title.trim(),
          line: dto.line.trim(),
          modality: dto.modality,
          period: dto.period,
          studentId: student.id,
        });
        await tx.save(thesis);
        for (const a of assignments) {
          if (a.role === 'asesor') await this.lockAndCheckCapacity(tx, a.tutorId);
          await tx.save(tx.create(ThesisTutor, { thesisId: thesis.id, tutorId: a.tutorId, role: a.role }));
        }
        return thesis.id;
      });
      return toView(await this.load(id));
    } catch (error) {
      if (isUniqueViolation(error)) throw new ConflictException('Este estudiante ya tiene una tesis registrada');
      throw error;
    }
  }

  /**
   * Coordinación (administrador) edita cualquier campo. El asesor de la tesis solo puede
   * mover el estado dentro de `ASESOR_STATUSES`.
   */
  async update(user: User, id: string, dto: UpdateThesisDto) {
    const thesis = await this.load(id);

    if (user.role !== 'administrador') {
      const isAsesor = thesis.tutors.some((t) => t.tutorId === user.id && t.role === 'asesor');
      if (!isAsesor) throw new ForbiddenException('Solo el asesor de la tesis puede actualizarla');

      if (dto.status && POST_JURY_STATUSES.includes(thesis.status)) {
        throw new ForbiddenException('La tesis ya pasó a jurado: el estado lo decide coordinación');
      }

      const { status, ...others } = dto;
      if (Object.values(others).some((v) => v !== undefined)) {
        throw new ForbiddenException('El asesor solo puede cambiar el estado de la tesis');
      }
      if (status && !ASESOR_STATUSES.includes(status)) {
        throw new ForbiddenException(`El asesor solo puede fijar: ${ASESOR_STATUSES.join(', ')}`);
      }
    }

    const { title, line, modality, status } = dto;
    if (title !== undefined) thesis.title = title.trim();
    if (line !== undefined) thesis.line = line.trim();
    if (modality !== undefined) thesis.modality = modality;
    if (status !== undefined) thesis.status = status;
    await this.theses.save(thesis);
    return toView(await this.load(id));
  }

  async setTutor(thesisId: string, tutorId: string, role: TutorRole) {
    await this.load(thesisId);
    await this.assertValidAssignments([{ tutorId, role }]);

    try {
      await this.db.transaction(async (tx) => {
        if (role === 'asesor') await this.lockAndCheckCapacity(tx, tutorId, thesisId);
        const existing = await tx.findOneBy(ThesisTutor, { thesisId, tutorId });
        if (existing) {
          existing.role = role;
          await tx.save(existing);
        } else {
          await tx.save(tx.create(ThesisTutor, { thesisId, tutorId, role }));
        }
      });
    } catch (error) {
      if (isUniqueViolation(error)) throw new ConflictException('La tesis ya tiene un asesor');
      throw error;
    }
    return toView(await this.load(thesisId));
  }

  async removeTutor(thesisId: string, tutorId: string) {
    const tutor = await this.tutors.findOneBy({ thesisId, tutorId });
    if (!tutor) throw new NotFoundException('Ese tutor no está asignado a la tesis');
    await this.tutors.remove(tutor);
  }

  /** Tesis que un docente asesora como asesor principal. */
  private advisorLoad(manager: EntityManager, tutorId: string, exceptThesisId?: string) {
    const qb = manager
      .createQueryBuilder(ThesisTutor, 'tt')
      .where(`tt.tutorId = :tutorId AND tt.role = 'asesor'`, { tutorId });
    if (exceptThesisId) qb.andWhere('tt.thesisId != :exceptThesisId', { exceptThesisId });
    return qb.getCount();
  }

  /**
   * Comprueba el cupo del asesor. Toma un candado por docente durante la transacción, para que
   * dos asignaciones simultáneas no superen el cupo.
   */
  private async lockAndCheckCapacity(tx: EntityManager, tutorId: string, exceptThesisId?: string) {
    await tx.query('SELECT pg_advisory_xact_lock(hashtext($1))', [`advisor:${tutorId}`]);
    const capacity = this.config.get<number>('ADVISOR_CAPACITY')!;
    if ((await this.advisorLoad(tx, tutorId, exceptThesisId)) >= capacity) {
      throw new ConflictException(`Este docente ya asesora el máximo de ${capacity} tesis`);
    }
  }

  /** Carga de cada docente activo como asesor, con su cupo. */
  async advisorsLoad() {
    const capacity = this.config.get<number>('ADVISOR_CAPACITY')!;
    const rows = await this.users
      .createQueryBuilder('u')
      .leftJoin(ThesisTutor, 'tt', `tt.tutorId = u.id AND tt.role = 'asesor'`)
      .select('u.id', 'id')
      .addSelect('u.name', 'name')
      .addSelect('u.area', 'area')
      .addSelect('count(tt.id)::int', 'load')
      .where(`u.role = 'docente' AND u.active = true`)
      .groupBy('u.id')
      .orderBy('count(tt.id)', 'DESC')
      .addOrderBy('u.name', 'ASC')
      .getRawMany<{ id: string; name: string; area: string | null; load: number }>();
    return {
      capacity,
      data: rows.map((r) => ({ ...r, capacity, full: r.load >= capacity })),
    };
  }

  /** Cada tutor debe ser un docente activo, sin repetirse, y como máximo un asesor. */
  private async assertValidAssignments(assignments: TutorAssignmentDto[]) {
    if (!assignments.length) return;

    const ids = assignments.map((a) => a.tutorId);
    if (new Set(ids).size !== ids.length) throw new BadRequestException('Hay tutores repetidos');
    if (assignments.filter((a) => a.role === 'asesor').length > 1) {
      throw new BadRequestException('Solo puede haber un asesor');
    }

    const found = await this.users.findBy(ids.map((id) => ({ id })));
    for (const id of ids) {
      const tutor = found.find((u) => u.id === id);
      if (!tutor || tutor.role !== 'docente' || !tutor.active) {
        throw new BadRequestException(`El usuario ${id} no es un docente activo`);
      }
    }
  }
}
