import { Brackets, Repository } from 'typeorm';
import { Assignment } from '../../assignments/assignment.entity.js';
import { Task } from '../../assignments/task.entity.js';
import { BadRequestError, ForbiddenError, NotFoundError } from '../../core/http/errors.js';
import { Defense } from '../../defenses/defense.entity.js';
import { CalendarEvent } from '../../schedule/event.entity.js';
import { TesisTutor } from '../../theses/thesis-tutor.entity.js';
import { Tesis } from '../../theses/thesis.entity.js';
import type { User } from '../../users/user.entity.js';
import type { ActualizarEventoDto, ConsultaCronograma, CrearEventoDto } from './dto/evento.dto.js';

const DIA = 86_400_000;
const RANGO_POR_DEFECTO_DIAS = 60;
const RANGO_MAXIMO_DIAS = 366;
const MAX_ELEMENTOS = 300;

/** Lo que el cronograma muestra: eventos guardados y fechas límite que se derivan de las entregas. */
export interface ElementoCronograma {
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

const ESTADOS_ABIERTOS = ['pendiente', 'observado'];

export const vistaEvento = (e: CalendarEvent) => ({
  id: e.id,
  kind: e.kind,
  title: e.title,
  detail: e.detail,
  startsAt: e.startsAt,
  location: e.location,
  thesis: e.thesis ? { id: e.thesis.id, code: e.thesis.codigo, studentName: e.thesis.estudiante.name } : null,
  createdBy: { id: e.creator.id, name: e.creator.name },
});

/** Cronograma: hitos, reuniones, fechas límite de entregas y defensas programadas. */
export class CronogramaService {
  constructor(
    private readonly eventos: Repository<CalendarEvent>,
    private readonly tareas: Repository<Task>,
    private readonly asignaciones: Repository<Assignment>,
    private readonly defensas: Repository<Defense>,
    private readonly tesis: Repository<Tesis>,
    private readonly tutoresTesis: Repository<TesisTutor>,
  ) {}

  // ── Cronograma ───────────────────────────────────────────────

  async cronograma(usuario: User, consulta: ConsultaCronograma): Promise<{ from: string; to: string; data: ElementoCronograma[] }> {
    const desde = consulta.desde ? new Date(consulta.desde) : new Date();
    const hasta = consulta.hasta
      ? new Date(consulta.hasta)
      : new Date(desde.getTime() + RANGO_POR_DEFECTO_DIAS * DIA);
    if (hasta <= desde) throw new BadRequestError('`hasta` debe ser posterior a `desde`');
    if (hasta.getTime() - desde.getTime() > RANGO_MAXIMO_DIAS * DIA) {
      throw new BadRequestError(`El rango no puede superar ${RANGO_MAXIMO_DIAS} días`);
    }

    const [guardados, fechasLimite, defensas] = await Promise.all([
      this.eventosGuardados(usuario, desde, hasta),
      this.fechasLimite(usuario, desde, hasta),
      this.defensasProgramadas(usuario, desde, hasta),
    ]);

    const data = [...guardados, ...fechasLimite, ...defensas]
      .sort((a, b) => a.startsAt.localeCompare(b.startsAt) || a.id.localeCompare(b.id))
      .slice(0, MAX_ELEMENTOS);
    return { from: desde.toISOString(), to: hasta.toISOString(), data };
  }

  private async eventosGuardados(usuario: User, desde: Date, hasta: Date): Promise<ElementoCronograma[]> {
    const qb = this.eventos
      .createQueryBuilder('e')
      .leftJoinAndSelect('e.thesis', 't')
      .leftJoinAndSelect('t.estudiante', 's')
      .innerJoinAndSelect('e.creator', 'c')
      .where('e.startsAt BETWEEN :from AND :to', { from: desde, to: hasta });

    if (usuario.role === 'universitario') {
      qb.andWhere(new Brackets((w) => w.where(`e.kind = 'hito'`).orWhere('t.estudianteId = :uid', { uid: usuario.id })));
    } else if (usuario.role === 'docente') {
      qb.andWhere(
        new Brackets((w) =>
          w
            .where(`e.kind = 'hito'`)
            .orWhere('e.createdBy = :uid', { uid: usuario.id })
            .orWhere('e.thesisId IN (SELECT thesis_id FROM thesis_tutors WHERE tutor_id = :uid)', { uid: usuario.id }),
        ),
      );
    } else if (usuario.role !== 'administrador') {
      qb.andWhere(`e.kind = 'hito'`);
    }

    const filas = await qb.orderBy('e.startsAt', 'ASC').take(MAX_ELEMENTOS).getMany();
    return filas.map((e) => ({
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
  private async defensasProgramadas(usuario: User, desde: Date, hasta: Date): Promise<ElementoCronograma[]> {
    const qb = this.defensas
      .createQueryBuilder('d')
      .innerJoinAndSelect('d.thesis', 't')
      .innerJoinAndSelect('t.estudiante', 's')
      .where(`d.status = 'programada'`)
      .andWhere('d.startsAt BETWEEN :from AND :to', { from: desde, to: hasta });

    const comoJurado = 't.id IN (SELECT thesis_id FROM jury_members WHERE juror_id = :uid)';
    if (usuario.role === 'universitario') qb.andWhere('t.estudianteId = :uid', { uid: usuario.id });
    else if (usuario.role === 'docente') {
      qb.andWhere(`(t.id IN (SELECT thesis_id FROM thesis_tutors WHERE tutor_id = :uid) OR ${comoJurado})`, {
        uid: usuario.id,
      });
    } else if (usuario.role === 'jurado') qb.andWhere(comoJurado, { uid: usuario.id });
    else if (usuario.role !== 'administrador') return [];

    const filas = await qb.orderBy('d.startsAt', 'ASC').take(MAX_ELEMENTOS).getMany();
    return filas.map((d) => ({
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
  private async fechasLimite(usuario: User, desde: Date, hasta: Date): Promise<ElementoCronograma[]> {
    if (usuario.role === 'universitario') {
      const filas = await this.tareas
        .createQueryBuilder('k')
        .innerJoinAndSelect('k.assignment', 'a')
        .innerJoinAndSelect('k.thesis', 't')
        .innerJoinAndSelect('t.estudiante', 's')
        .innerJoinAndSelect('a.creator', 'c')
        .where('t.estudianteId = :uid', { uid: usuario.id })
        .andWhere('k.status IN (:...open)', { open: ESTADOS_ABIERTOS })
        .andWhere('a.dueAt BETWEEN :from AND :to', { from: desde, to: hasta })
        .getMany();
      return filas.map((k) => ({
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

    if (usuario.role === 'docente') {
      const filas = await this.asignaciones
        .createQueryBuilder('a')
        .innerJoin('a.tasks', 'k', 'k.status IN (:...open)', { open: ESTADOS_ABIERTOS })
        .select('a.id', 'id')
        .addSelect('a.title', 'title')
        .addSelect('a.dueAt', 'dueAt')
        .addSelect('count(k.id)::int', 'pending')
        .where('a.createdBy = :uid', { uid: usuario.id })
        .andWhere('a.dueAt BETWEEN :from AND :to', { from: desde, to: hasta })
        .groupBy('a.id')
        .getRawMany<{ id: string; title: string; dueAt: Date; pending: number }>();
      return filas.map((a) => ({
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

  async crear(usuario: User, dto: CrearEventoDto) {
    let thesisId: string | null = null;

    if (dto.kind === 'hito') {
      if (usuario.role !== 'administrador') throw new ForbiddenError('Solo coordinación crea hitos');
      if (dto.thesisId) throw new BadRequestError('Un hito es global: no lleva tesis');
    } else {
      if (!dto.thesisId) throw new BadRequestError('Una reunión necesita la tesis del estudiante');
      if (!(await this.tesis.existsBy({ id: dto.thesisId }))) throw new BadRequestError('La tesis no existe');
      if (
        usuario.role !== 'administrador' &&
        !(await this.tutoresTesis.existsBy({ tesisId: dto.thesisId, tutorId: usuario.id }))
      ) {
        throw new ForbiddenError('Solo puedes citar a estudiantes que tutoras');
      }
      thesisId = dto.thesisId;
    }

    const guardado = await this.eventos.save(
      this.eventos.create({
        kind: dto.kind,
        title: dto.title.trim(),
        detail: dto.detail?.trim() ?? '',
        startsAt: new Date(dto.startsAt),
        location: dto.location?.trim() ?? null,
        thesisId,
        createdBy: usuario.id,
      }),
    );
    return this.obtener(guardado.id);
  }

  async actualizar(usuario: User, id: string, dto: ActualizarEventoDto) {
    const evento = await this.propio(usuario, id);
    if (dto.title !== undefined) evento.title = dto.title.trim();
    if (dto.detail !== undefined) evento.detail = dto.detail.trim();
    if (dto.startsAt !== undefined) evento.startsAt = new Date(dto.startsAt);
    if (dto.location !== undefined) evento.location = dto.location.trim();
    await this.eventos.save(evento);
    return this.obtener(id);
  }

  async eliminar(usuario: User, id: string) {
    const evento = await this.propio(usuario, id);
    await this.eventos.remove(evento);
  }

  private async obtener(id: string) {
    const evento = await this.eventos.findOne({
      where: { id },
      relations: { thesis: { estudiante: true }, creator: true },
    });
    if (!evento) throw new NotFoundError('Evento no encontrado');
    return vistaEvento(evento);
  }

  /** Solo quien creó el evento (o un administrador) lo modifica. */
  private async propio(usuario: User, id: string) {
    const evento = await this.eventos.findOneBy({ id });
    if (!evento) throw new NotFoundError('Evento no encontrado');
    if (usuario.role !== 'administrador' && evento.createdBy !== usuario.id) {
      throw new ForbiddenError('Este evento lo creó otro usuario');
    }
    return evento;
  }
}
