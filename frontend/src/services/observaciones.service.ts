import { http, listarTodo } from '@/services/http'
import type { ObservacionApi } from '@/models/tarea.model'

export function listarObservaciones(params: Record<string, unknown> = {}): Promise<ObservacionApi[]> {
  return listarTodo<ObservacionApi>('/observations', params)
}

export function resolverObservacion(id: string): Promise<void> {
  return http.post(`/observations/${id}/resolve`).then(() => undefined)
}
