import { http } from '@/services/http'
import type { NotificacionesApi } from '@/models/notificacion.model'

export function listarNotificaciones(): Promise<NotificacionesApi> {
  return http.get<NotificacionesApi>('/notificaciones', { params: { limite: 20 } }).then((r) => r.data)
}

export function marcarNotificacionLeida(id: string): Promise<void> {
  return http.post(`/notificaciones/${id}/leer`).then(() => undefined)
}

export function marcarTodasLeidas(): Promise<void> {
  return http.post('/notificaciones/leer-todas').then(() => undefined)
}
