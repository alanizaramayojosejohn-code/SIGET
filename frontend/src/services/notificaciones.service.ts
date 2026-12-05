import { http } from '@/services/http'
import type { NotificacionesApi } from '@/models/notificacion.model'

export function listarNotificaciones(): Promise<NotificacionesApi> {
  return http.get<NotificacionesApi>('/notifications', { params: { limite: 20 } }).then((r) => r.data)
}

export function marcarNotificacionLeida(id: string): Promise<void> {
  return http.post(`/notifications/${id}/read`).then(() => undefined)
}

export function marcarTodasLeidas(): Promise<void> {
  return http.post('/notifications/read-all').then(() => undefined)
}
