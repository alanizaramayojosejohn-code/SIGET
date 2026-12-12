import { http, listarTodo } from '@/services/http'
import type { ListarObservacionesParams, ObservacionApi } from '@/models/tarea.model'

export function listarObservaciones(params: ListarObservacionesParams = {}): Promise<ObservacionApi[]> {
  return listarTodo<ObservacionApi>('/observations', params)
}

export function resolverObservacion(id: string): Promise<void> {
  return http.post(`/observations/${id}/resolve`).then(() => undefined)
}
