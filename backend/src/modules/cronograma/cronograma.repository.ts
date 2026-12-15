import { Brackets, DataSource, EntityManager } from 'typeorm';
import type { Usuario } from '../usuarios/usuario.entity.js';
import { Evento } from './evento.entity.js';

/** Acceso a datos de los eventos guardados del cronograma (reuniones e hitos). */
export class CronogramaRepository {
  constructor(
    private readonly db: DataSource,
    private readonly manager: EntityManager = db.manager,
  ) {}

  /** Eventos del rango que el rol del usuario puede ver (los hitos los ve cualquiera). */
  eventosVisibles(usuario: Usuario, desde: Date, hasta: Date, limite: number): Promise<Evento[]> {
    const qb = this.manager
      .getRepository(Evento)
      .createQueryBuilder('e')
      .leftJoinAndSelect('e.tesis', 't')
      .leftJoinAndSelect('t.estudiante', 's')
      .innerJoinAndSelect('e.creador', 'c')
      .where('e.iniciaEn BETWEEN :desde AND :hasta', { desde, hasta });

    if (usuario.rol === 'universitario') {
      qb.andWhere(new Brackets((w) => w.where(`e.tipo = 'hito'`).orWhere('t.estudianteId = :usuarioId', { usuarioId: usuario.id })));
    } else if (usuario.rol === 'docente') {
      qb.andWhere(
        new Brackets((w) =>
          w
            .where(`e.tipo = 'hito'`)
            .orWhere('e.creadoPor = :usuarioId', { usuarioId: usuario.id })
            .orWhere('e.tesisId IN (SELECT tesis_id FROM tesis_tutores WHERE tutor_id = :usuarioId)', { usuarioId: usuario.id }),
        ),
      );
    } else if (usuario.rol !== 'administrador') {
      qb.andWhere(`e.tipo = 'hito'`);
    }

    return qb.orderBy('e.iniciaEn', 'ASC').take(limite).getMany();
  }

  /** Evento con su tesis, estudiante y creador, o `null`. */
  buscarCompleto(id: string): Promise<Evento | null> {
    return this.manager.findOne(Evento, {
      where: { id },
      relations: { tesis: { estudiante: true }, creador: true },
    });
  }

  /** Evento sin relaciones, o `null`. */
  buscarSimple(id: string): Promise<Evento | null> {
    return this.manager.findOneBy(Evento, { id });
  }

  crear(datos: Partial<Evento>): Promise<Evento> {
    return this.manager.save(this.manager.create(Evento, datos));
  }

  guardar(evento: Evento): Promise<Evento> {
    return this.manager.save(evento);
  }

  async eliminar(evento: Evento): Promise<void> {
    await this.manager.remove(evento);
  }
}
