import { DataSource, EntityManager, IsNull, type FindOptionsWhere } from 'typeorm';
import { Notificacion } from './notificacion.entity.js';

/** Acceso a datos de los avisos de cada usuario. */
export class NotificacionesRepository {
  constructor(
    private readonly db: DataSource,
    private readonly manager: EntityManager = db.manager,
  ) {}

  /** Página de avisos del usuario, el más reciente primero; con `soloNoLeidas`, solo los pendientes. */
  listarDeUsuario(
    usuarioId: string,
    soloNoLeidas: boolean,
    pagina: number,
    limite: number,
  ): Promise<[Notificacion[], number]> {
    const where: FindOptionsWhere<Notificacion> = { usuarioId };
    if (soloNoLeidas) where.leidaEn = IsNull();
    return this.manager.findAndCount(Notificacion, {
      where,
      order: { creadoEn: 'DESC', id: 'DESC' },
      skip: (pagina - 1) * limite,
      take: limite,
    });
  }

  contarNoLeidas(usuarioId: string): Promise<number> {
    return this.manager.countBy(Notificacion, { usuarioId, leidaEn: IsNull() });
  }

  /** Aviso del usuario (no se pueden leer los de otro), o `null`. */
  buscarDeUsuario(id: string, usuarioId: string): Promise<Notificacion | null> {
    return this.manager.findOneBy(Notificacion, { id, usuarioId });
  }

  guardar(notificacion: Notificacion): Promise<Notificacion> {
    return this.manager.save(notificacion);
  }

  /** Marca como leídos todos los avisos pendientes del usuario; devuelve cuántos cambió. */
  async marcarTodasLeidas(usuarioId: string): Promise<number> {
    const { affected } = await this.manager.update(
      Notificacion,
      { usuarioId, leidaEn: IsNull() },
      { leidaEn: new Date() },
    );
    return affected ?? 0;
  }
}
