import { http, listarTodo } from '@/services/http'
import type { ListarTareasParams, TareaApi } from '@/models/tarea.model'

export function listarTareas(params: ListarTareasParams = {}): Promise<TareaApi[]> {
  return listarTodo<TareaApi>('/tasks', params)
}

export function obtenerTarea(id: string): Promise<TareaApi> {
  return http.get<TareaApi>(`/tasks/${id}`).then((r) => r.data)
}

export function revisarTarea(
  id: string,
  decision: 'aprobado' | 'observado',
  observaciones?: string[],
): Promise<void> {
  return http
    .post(`/tasks/${id}/review`, { decision, observations: observaciones })
    .then(() => undefined)
}

export function subirEntrega(id: string, archivo: File, comentario: string): Promise<void> {
  const form = new FormData()
  form.append('file', archivo)
  if (comentario) form.append('comment', comentario)
  return http.post(`/tasks/${id}/submissions`, form).then(() => undefined)
}

export function descargarEntrega(tareaId: string, entregaId: string): Promise<Blob> {
  return http
    .get<Blob>(`/tasks/${tareaId}/submissions/${entregaId}/file`, { responseType: 'blob' })
    .then((r) => r.data)
}

export function descargarMaterial(tareaId: string, materialId: string): Promise<Blob> {
  return http
    .get<Blob>(`/tasks/${tareaId}/materials/${materialId}/file`, { responseType: 'blob' })
    .then((r) => r.data)
}
