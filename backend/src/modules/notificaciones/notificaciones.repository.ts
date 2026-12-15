import { DataSource, EntityManager, IsNull, type FindOptionsWhere } from 'typeorm';
import { Notification } from './notificacion.entity.js';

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
  ): Promise<[Notification[], number]> {
    const where: FindOptionsWhere<Notification> = { userId: usuarioId };
    if (soloNoLeidas) where.readAt = IsNull();
    return this.manager.findAndCount(Notification, {
      where,
      order: { createdAt: 'DESC', id: 'DESC' },
      skip: (pagina - 1) * limite,
      take: limite,
    });
  }

  contarNoLeidas(usuarioId: string): Promise<number> {
    return this.manager.countBy(Notification, { userId: usuarioId, readAt: IsNull() });
  }

  /** Aviso del usuario (no se pueden leer los de otro), o `null`. */
  buscarDeUsuario(id: string, usuarioId: string): Promise<Notification | null> {
    return this.manager.findOneBy(Notification, { id, userId: usuarioId });
  }

  guardar(notificacion: Notification): Promise<Notification> {
    return this.manager.save(notificacion);
  }

  /** Marca como leídos todos los avisos pendientes del usuario; devuelve cuántos cambió. */
  async marcarTodasLeidas(usuarioId: string): Promise<number> {
    const { affected } = await this.manager.update(
      Notification,
      { userId: usuarioId, readAt: IsNull() },
      { readAt: new Date() },
    );
    return affected ?? 0;
  }
}
