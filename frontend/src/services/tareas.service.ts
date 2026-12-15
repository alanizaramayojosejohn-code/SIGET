import { http, listarTodo } from '@/services/http'
import type { ListarTareasParams, TareaApi } from '@/models/tarea.model'

export function listarTareas(params: ListarTareasParams = {}): Promise<TareaApi[]> {
  return listarTodo<TareaApi>('/tasks', params)
}

export function obtenerTarea(id: string): Promise<TareaApi> {
  return http.get<TareaApi>(`/tasks/${id}`).then((r) => r.data)
}

export function descargarMaterial(tareaId: string, materialId: string): Promise<Blob> {
  return http
    .get<Blob>(`/tasks/${tareaId}/materials/${materialId}/file`, { responseType: 'blob' })
    .then((r) => r.data)
}
