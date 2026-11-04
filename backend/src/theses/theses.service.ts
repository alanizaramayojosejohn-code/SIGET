import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { User } from '../users/user.entity.js';
import type { CreateThesisDto, ListThesesQuery, TutorAssignmentDto, UpdateThesisDto } from './dto/thesis.dto.js';
import { ASESOR_STATUSES, TUTOR_ROLES, type TutorRole } from './thesis.constants.js';
import { ThesisTutor } from './thesis-tutor.entity.js';
import { Thesis } from './thesis.entity.js';

const POSTGRES_UNIQUE_VIOLATION = '23505';
const isUniqueViolation = (error: unknown) => (error as { code?: string }).code === POSTGRES_UNIQUE_VIOLATION;

const RELATIONS = { student: true, tutors: { tutor: true } } as const;

/** Lo que la API expone de una tesis (sin datos internos de la base). */
export function toView(t: Thesis) {
  const orden = (r: TutorRole) => TUTOR_ROLES.indexOf(r);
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
  };
}

@Injectable()
export class ThesesService {
  constructor(
    @InjectRepository(Thesis) private readonly theses: Repository<Thesis>,
    @InjectRepository(ThesisTutor) private readonly tutors: Repository<ThesisTutor>,
    @InjectRepository(User) private readonly users: Repository<User>,
    private readonly db: DataSource,
  ) {}

  // ── Lectura ──────────────────────────────────────────────────

  /** Lista paginada, limitada a lo que el usuario puede ver según su rol. */
  async list(user: User, query: ListThesesQuery) {
    const qb = this.theses
      .createQueryBuilder('t')
      .innerJoinAndSelect('t.student', 's')
      .leftJoinAndSelect('t.tutors', 'tt')
      .leftJoinAndSelect('tt.tutor', 'tu');

    if (user.role === 'universitario') qb.andWhere('t.studentId = :uid', { uid: user.id });
    else if (user.role === 'docente') {
      qb.andWhere('t.id IN (SELECT thesis_id FROM thesis_tutors WHERE tutor_id = :uid)', { uid: user.id });
    } else if (user.role !== 'administrador') qb.andWhere('1 = 0');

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

  private async load(id: string) {
    const thesis = await this.theses.findOne({ where: { id }, relations: RELATIONS });
    if (!thesis) throw new NotFoundException('Tesis no encontrada');
    return thesis;
  }

  private assertCanView(user: User, thesis: Thesis) {
    const allowed =
      user.role === 'administrador' ||
      (user.role === 'universitario' && thesis.studentId === user.id) ||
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
      const existing = await this.tutors.findOneBy({ thesisId, tutorId });
      if (existing) {
        existing.role = role;
        await this.tutors.save(existing);
      } else {
        await this.tutors.save(this.tutors.create({ thesisId, tutorId, role }));
      }
    } catch (error) {
      if (isUniqueViolation(error)) throw new ConflictException('La tesis ya tiene un asesor');
      throw error;
    }
    return toView(await this.load(thesisId));
  }

  async removeTutor(thesisId: string, tutorId: string) {
    const result = await this.tutors.delete({ thesisId, tutorId });
    if (!result.affected) throw new NotFoundException('Ese tutor no está asignado a la tesis');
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
