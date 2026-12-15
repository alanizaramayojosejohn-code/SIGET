import { http, listarTodo } from '@/services/http'
import type { ListarTareasParams, TareaApi } from '@/models/tarea.model'

export function listarTareas(params: ListarTareasParams = {}): Promise<TareaApi[]> {
  return listarTodo<TareaApi>('/tareas', params)
}

export function obtenerTarea(id: string): Promise<TareaApi> {
  return http.get<TareaApi>(`/tareas/${id}`).then((r) => r.data)
}

export function descargarMaterial(tareaId: string, materialId: string): Promise<Blob> {
  return http
    .get<Blob>(`/tareas/${tareaId}/materiales/${materialId}/archivo`, { responseType: 'blob' })
    .then((r) => r.data)
}
