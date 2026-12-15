import { Brackets, DataSource, EntityManager } from 'typeorm';
import type { User } from '../usuarios/usuario.entity.js';
import { CalendarEvent } from './evento.entity.js';

/** Acceso a datos de los eventos guardados del cronograma (reuniones e hitos). */
export class CronogramaRepository {
  constructor(
    private readonly db: DataSource,
    private readonly manager: EntityManager = db.manager,
  ) {}

  /** Eventos del rango que el rol del usuario puede ver (los hitos los ve cualquiera). */
  eventosVisibles(usuario: User, desde: Date, hasta: Date, limite: number): Promise<CalendarEvent[]> {
    const qb = this.manager
      .getRepository(CalendarEvent)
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

    return qb.orderBy('e.startsAt', 'ASC').take(limite).getMany();
  }

  /** Evento con su tesis, estudiante y creador, o `null`. */
  buscarCompleto(id: string): Promise<CalendarEvent | null> {
    return this.manager.findOne(CalendarEvent, {
      where: { id },
      relations: { thesis: { estudiante: true }, creator: true },
    });
  }

  /** Evento sin relaciones, o `null`. */
  buscarSimple(id: string): Promise<CalendarEvent | null> {
    return this.manager.findOneBy(CalendarEvent, { id });
  }

  crear(datos: Partial<CalendarEvent>): Promise<CalendarEvent> {
    return this.manager.save(this.manager.create(CalendarEvent, datos));
  }

  guardar(evento: CalendarEvent): Promise<CalendarEvent> {
    return this.manager.save(evento);
  }

  async eliminar(evento: CalendarEvent): Promise<void> {
    await this.manager.remove(evento);
  }
}
