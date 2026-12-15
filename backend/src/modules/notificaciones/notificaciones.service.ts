import { ErrorNoEncontrado } from '../../core/http/errores.js';
import type { ListarNotificacionesDto } from './dto/listar-notificaciones.dto.js';
import type { Notificacion } from './notificacion.entity.js';
import type { Usuario } from '../usuarios/usuario.entity.js';
import type { NotificacionesRepository } from './notificaciones.repository.js';

const vista = (notificacion: Notificacion) => ({
  id: notificacion.id,
  tipo: notificacion.tipo,
  titulo: notificacion.titulo,
  detalle: notificacion.detalle,
  enlace: notificacion.enlace,
  creadoEn: notificacion.creadoEn,
  leidaEn: notificacion.leidaEn,
});

/** Avisos del usuario autenticado. */
export class NotificacionesService {
  constructor(private readonly repo: NotificacionesRepository) {}

  /** Mis avisos, el más reciente primero, con el total de no leídos (para el contador de la campana). */
  async listar(usuario: Usuario, consulta: ListarNotificacionesDto) {
    const [filas, total] = await this.repo.listarDeUsuario(usuario.id, Boolean(consulta.noLeidas), consulta.pagina, consulta.limite);
    const noLeidas = await this.repo.contarNoLeidas(usuario.id);
    return { datos: filas.map(vista), total, noLeidas, pagina: consulta.pagina, limite: consulta.limite };
  }

  /** Marca un aviso propio como leído (idempotente). */
  async marcarLeida(usuario: Usuario, id: string) {
    const notificacion = await this.repo.buscarDeUsuario(id, usuario.id);
    if (!notificacion) throw new ErrorNoEncontrado('Notificación no encontrada');
    if (!notificacion.leidaEn) {
      notificacion.leidaEn = new Date();
      await this.repo.guardar(notificacion);
    }
    return vista(notificacion);
  }

  async marcarTodasLeidas(usuario: Usuario) {
    return { actualizadas: await this.repo.marcarTodasLeidas(usuario.id) };
  }
}
