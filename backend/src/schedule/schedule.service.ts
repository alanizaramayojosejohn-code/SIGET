import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Brackets, Repository } from 'typeorm';
import { Assignment } from '../assignments/assignment.entity.js';
import { Task } from '../assignments/task.entity.js';
import { Defense } from '../defenses/defense.entity.js';
import { TesisTutor } from '../theses/thesis-tutor.entity.js';
import { Tesis } from '../theses/thesis.entity.js';
import type { User } from '../users/user.entity.js';
import type { CreateEventDto, ScheduleQuery, UpdateEventDto } from './dto/event.dto.js';
import { CalendarEvent } from './event.entity.js';

const DAY = 86_400_000;
const DEFAULT_RANGE_DAYS = 60;
const MAX_RANGE_DAYS = 366;
const MAX_ITEMS = 300;

/** Lo que el cronograma muestra: eventos guardados y fechas límite que se derivan de las entregas. */
export interface ScheduleItem {
  id: string;
  kind: 'reunion' | 'hito' | 'entrega' | 'sustentacion';
  title: string;
  detail: string;
  startsAt: string;
  location: string | null;
  thesis: { id: string; code: string; studentName: string } | null;
  /** De dónde sale el elemento, para que el frontend pueda enlazarlo. */
  ref: { type: 'event' | 'task' | 'assignment' | 'defense'; id: string };
  /** Quién creó el evento guardado (puede editarlo o borrarlo); `null` en las fechas derivadas. */
  createdBy?: { id: string; name: string } | null;
}

const OPEN_STATUSES = ['pendiente', 'observado'];

export const eventView = (e: CalendarEvent) => ({
  id: e.id,
  kind: e.kind,
  title: e.title,
  detail: e.detail,
  startsAt: e.startsAt,
  location: e.location,
  thesis: e.thesis ? { id: e.thesis.id, code: e.thesis.codigo, studentName: e.thesis.estudiante.name } : null,
  createdBy: { id: e.creator.id, name: e.creator.name },
});

@Injectable()
export class ScheduleService {
  constructor(
    @InjectRepository(CalendarEvent) private readonly events: Repository<CalendarEvent>,
    @InjectRepository(Task) private readonly tasks: Repository<Task>,
    @InjectRepository(Assignment) private readonly assignments: Repository<Assignment>,
    @InjectRepository(Defense) private readonly defenses: Repository<Defense>,
    @InjectRepository(Tesis) private readonly theses: Repository<Tesis>,
    @InjectRepository(TesisTutor) private readonly thesisTutors: Repository<TesisTutor>,
  ) {}

  // ── Cronograma ───────────────────────────────────────────────

  async schedule(user: User, query: ScheduleQuery): Promise<{ from: string; to: string; data: ScheduleItem[] }> {
    const from = query.from ? new Date(query.from) : new Date();
    const to = query.to ? new Date(query.to) : new Date(from.getTime() + DEFAULT_RANGE_DAYS * DAY);
    if (to <= from) throw new BadRequestException('`to` debe ser posterior a `from`');
    if (to.getTime() - from.getTime() > MAX_RANGE_DAYS * DAY) {
      throw new BadRequestException(`El rango no puede superar ${MAX_RANGE_DAYS} días`);
    }

    const [stored, deadlines, defenses] = await Promise.all([
      this.storedEvents(user, from, to),
      this.deadlines(user, from, to),
      this.defenseItems(user, from, to),
    ]);

    const data = [...stored, ...deadlines, ...defenses]
      .sort((a, b) => a.startsAt.localeCompare(b.startsAt) || a.id.localeCompare(b.id))
      .slice(0, MAX_ITEMS);
    return { from: from.toISOString(), to: to.toISOString(), data };
  }

  private async storedEvents(user: User, from: Date, to: Date): Promise<ScheduleItem[]> {
    const qb = this.events
      .createQueryBuilder('e')
      .leftJoinAndSelect('e.thesis', 't')
      .leftJoinAndSelect('t.estudiante', 's')
      .innerJoinAndSelect('e.creator', 'c')
      .where('e.startsAt BETWEEN :from AND :to', { from, to });

    if (user.role === 'universitario') {
      qb.andWhere(new Brackets((w) => w.where(`e.kind = 'hito'`).orWhere('t.estudianteId = :uid', { uid: user.id })));
    } else if (user.role === 'docente') {
      qb.andWhere(
        new Brackets((w) =>
          w
            .where(`e.kind = 'hito'`)
            .orWhere('e.createdBy = :uid', { uid: user.id })
            .orWhere('e.thesisId IN (SELECT thesis_id FROM thesis_tutors WHERE tutor_id = :uid)', { uid: user.id }),
        ),
      );
    } else if (user.role !== 'administrador') {
      qb.andWhere(`e.kind = 'hito'`);
    }

    const rows = await qb.orderBy('e.startsAt', 'ASC').take(MAX_ITEMS).getMany();
    return rows.map((e) => ({
      id: e.id,
      kind: e.kind,
      title: e.title,
      detail: e.detail,
      startsAt: e.startsAt.toISOString(),
      location: e.location,
      thesis: e.thesis ? { id: e.thesis.id, code: e.thesis.codigo, studentName: e.thesis.estudiante.name } : null,
      ref: { type: 'event', id: e.id },
      createdBy: { id: e.creator.id, name: e.creator.name },
    }));
  }

  /** Defensas programadas de las tesis a las que el usuario tiene acceso. */
  private async defenseItems(user: User, from: Date, to: Date): Promise<ScheduleItem[]> {
    const qb = this.defenses
      .createQueryBuilder('d')
      .innerJoinAndSelect('d.thesis', 't')
      .innerJoinAndSelect('t.estudiante', 's')
      .where(`d.status = 'programada'`)
      .andWhere('d.startsAt BETWEEN :from AND :to', { from, to });

    const asJuror = 't.id IN (SELECT thesis_id FROM jury_members WHERE juror_id = :uid)';
    if (user.role === 'universitario') qb.andWhere('t.estudianteId = :uid', { uid: user.id });
    else if (user.role === 'docente') {
      qb.andWhere(`(t.id IN (SELECT thesis_id FROM thesis_tutors WHERE tutor_id = :uid) OR ${asJuror})`, { uid: user.id });
    } else if (user.role === 'jurado') qb.andWhere(asJuror, { uid: user.id });
    else if (user.role !== 'administrador') return [];

    const rows = await qb.orderBy('d.startsAt', 'ASC').take(MAX_ITEMS).getMany();
    return rows.map((d) => ({
      id: d.id,
      kind: 'sustentacion',
      title: `Defensa: ${d.thesis.estudiante.name}`,
      detail: d.thesis.titulo,
      startsAt: d.startsAt.toISOString(),
      location: d.place,
      thesis: { id: d.thesis.id, code: d.thesis.codigo, studentName: d.thesis.estudiante.name },
      ref: { type: 'defense', id: d.id },
    }));
  }

  /** Fechas límite de entregas aún abiertas: una por tarea (estudiante) o por entrega (docente). */
  private async deadlines(user: User, from: Date, to: Date): Promise<ScheduleItem[]> {
    if (user.role === 'universitario') {
      const rows = await this.tasks
        .createQueryBuilder('k')
        .innerJoinAndSelect('k.assignment', 'a')
        .innerJoinAndSelect('k.thesis', 't')
        .innerJoinAndSelect('t.estudiante', 's')
        .innerJoinAndSelect('a.creator', 'c')
        .where('t.estudianteId = :uid', { uid: user.id })
        .andWhere('k.status IN (:...open)', { open: OPEN_STATUSES })
        .andWhere('a.dueAt BETWEEN :from AND :to', { from, to })
        .getMany();
      return rows.map((k) => ({
        id: k.id,
        kind: 'entrega',
        title: `Entrega: ${k.assignment.title}`,
        detail: k.assignment.creator.name,
        startsAt: k.assignment.dueAt.toISOString(),
        location: null,
        thesis: { id: k.thesis.id, code: k.thesis.codigo, studentName: k.thesis.estudiante.name },
        ref: { type: 'task', id: k.id },
      }));
    }

    if (user.role === 'docente') {
      const rows = await this.assignments
        .createQueryBuilder('a')
        .innerJoin('a.tasks', 'k', 'k.status IN (:...open)', { open: OPEN_STATUSES })
        .select('a.id', 'id')
        .addSelect('a.title', 'title')
        .addSelect('a.dueAt', 'dueAt')
        .addSelect('count(k.id)::int', 'pending')
        .where('a.createdBy = :uid', { uid: user.id })
        .andWhere('a.dueAt BETWEEN :from AND :to', { from, to })
        .groupBy('a.id')
        .getRawMany<{ id: string; title: string; dueAt: Date; pending: number }>();
      return rows.map((a) => ({
        id: a.id,
        kind: 'entrega',
        title: `Vence: ${a.title}`,
        detail: `${a.pending} estudiante${a.pending === 1 ? '' : 's'} sin entregar`,
        startsAt: new Date(a.dueAt).toISOString(),
        location: null,
        thesis: null,
        ref: { type: 'assignment', id: a.id },
      }));
    }

    return [];
  }

  // ── Eventos ──────────────────────────────────────────────────

  async create(user: User, dto: CreateEventDto) {
    let thesisId: string | null = null;

    if (dto.kind === 'hito') {
      if (user.role !== 'administrador') throw new ForbiddenException('Solo coordinación crea hitos');
      if (dto.thesisId) throw new BadRequestException('Un hito es global: no lleva tesis');
    } else {
      if (!dto.thesisId) throw new BadRequestException('Una reunión necesita la tesis del estudiante');
      if (!(await this.theses.existsBy({ id: dto.thesisId }))) throw new BadRequestException('La tesis no existe');
      if (user.role !== 'administrador' && !(await this.thesisTutors.existsBy({ tesisId: dto.thesisId, tutorId: user.id }))) {
        throw new ForbiddenException('Solo puedes citar a estudiantes que tutoras');
      }
      thesisId = dto.thesisId;
    }

    const saved = await this.events.save(
      this.events.create({
        kind: dto.kind,
        title: dto.title.trim(),
        detail: dto.detail?.trim() ?? '',
        startsAt: new Date(dto.startsAt),
        location: dto.location?.trim() ?? null,
        thesisId,
        createdBy: user.id,
      }),
    );
    return this.get(saved.id);
  }

  async update(user: User, id: string, dto: UpdateEventDto) {
    const event = await this.owned(user, id);
    if (dto.title !== undefined) event.title = dto.title.trim();
    if (dto.detail !== undefined) event.detail = dto.detail.trim();
    if (dto.startsAt !== undefined) event.startsAt = new Date(dto.startsAt);
    if (dto.location !== undefined) event.location = dto.location.trim();
    await this.events.save(event);
    return this.get(id);
  }

  async remove(user: User, id: string) {
    const event = await this.owned(user, id);
    await this.events.remove(event);
  }

  private async get(id: string) {
    const event = await this.events.findOne({ where: { id }, relations: { thesis: { estudiante: true }, creator: true } });
    if (!event) throw new NotFoundException('Evento no encontrado');
    return eventView(event);
  }

  /** Solo quien creó el evento (o un administrador) lo modifica. */
  private async owned(user: User, id: string) {
    const event = await this.events.findOneBy({ id });
    if (!event) throw new NotFoundException('Evento no encontrado');
    if (user.role !== 'administrador' && event.createdBy !== user.id) {
      throw new ForbiddenException('Este evento lo creó otro usuario');
    }
    return event;
  }
}
