import { IsNull, Repository, type FindOptionsWhere } from 'typeorm';
import { NotFoundError } from '../../core/http/errors.js';
import type { ListarNotificacionesDto } from './dto/listar-notificaciones.dto.js';
import type { Notification } from '../../notifications/notification.entity.js';
import type { User } from '../../users/user.entity.js';

const vista = (notificacion: Notification) => ({
  id: notificacion.id,
  kind: notificacion.kind,
  title: notificacion.title,
  detail: notificacion.detail,
  link: notificacion.link,
  createdAt: notificacion.createdAt,
  readAt: notificacion.readAt,
});

/** Avisos del usuario autenticado. */
export class NotificacionesService {
  constructor(private readonly notificaciones: Repository<Notification>) {}

  /** Mis avisos, el más reciente primero, con el total de no leídos (para el contador de la campana). */
  async listar(usuario: User, consulta: ListarNotificacionesDto) {
    const condiciones: FindOptionsWhere<Notification> = { userId: usuario.id };
    if (consulta.noLeidas) condiciones.readAt = IsNull();
    const [filas, total] = await this.notificaciones.findAndCount({
      where: condiciones,
      order: { createdAt: 'DESC', id: 'DESC' },
      skip: (consulta.pagina - 1) * consulta.limite,
      take: consulta.limite,
    });
    const noLeidas = await this.notificaciones.countBy({ userId: usuario.id, readAt: IsNull() });
    return { data: filas.map(vista), total, unread: noLeidas, page: consulta.pagina, limit: consulta.limite };
  }

  /** Marca un aviso propio como leído (idempotente). */
  async marcarLeida(usuario: User, id: string) {
    const notificacion = await this.notificaciones.findOneBy({ id, userId: usuario.id });
    if (!notificacion) throw new NotFoundError('Notificación no encontrada');
    if (!notificacion.readAt) {
      notificacion.readAt = new Date();
      await this.notificaciones.save(notificacion);
    }
    return vista(notificacion);
  }

  async marcarTodasLeidas(usuario: User) {
    const { affected } = await this.notificaciones.update(
      { userId: usuario.id, readAt: IsNull() },
      { readAt: new Date() },
    );
    return { updated: affected ?? 0 };
  }
}
