import { NotFoundError } from '../../core/http/errors.js';
import type { ListarNotificacionesDto } from './dto/listar-notificaciones.dto.js';
import type { Notification } from './notificacion.entity.js';
import type { User } from '../usuarios/usuario.entity.js';
import type { NotificacionesRepository } from './notificaciones.repository.js';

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
  constructor(private readonly repo: NotificacionesRepository) {}

  /** Mis avisos, el más reciente primero, con el total de no leídos (para el contador de la campana). */
  async listar(usuario: User, consulta: ListarNotificacionesDto) {
    const [filas, total] = await this.repo.listarDeUsuario(usuario.id, Boolean(consulta.noLeidas), consulta.pagina, consulta.limite);
    const noLeidas = await this.repo.contarNoLeidas(usuario.id);
    return { data: filas.map(vista), total, unread: noLeidas, page: consulta.pagina, limit: consulta.limite };
  }

  /** Marca un aviso propio como leído (idempotente). */
  async marcarLeida(usuario: User, id: string) {
    const notificacion = await this.repo.buscarDeUsuario(id, usuario.id);
    if (!notificacion) throw new NotFoundError('Notificación no encontrada');
    if (!notificacion.readAt) {
      notificacion.readAt = new Date();
      await this.repo.guardar(notificacion);
    }
    return vista(notificacion);
  }

  async marcarTodasLeidas(usuario: User) {
    return { updated: await this.repo.marcarTodasLeidas(usuario.id) };
  }
}
