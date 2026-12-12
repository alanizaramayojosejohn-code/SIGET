import { http, listarTodo } from '@/services/http'
import type { TareaApi } from '@/models/tarea.model'

export interface DatosAsignacion {
  title: string
  description: string
  dueAt: string
  thesisIds: string[]
}

/** Entrega (asignación) que el docente crea y asigna a los estudiantes de sus tesis. */
export interface AsignacionApi {
  id: string
  title: string
  description: string
  dueAt: string
  createdAt: string
  createdBy: { id: string; name: string }
  materials: { id: string; originalName: string; mimeType: string; kind: 'documento' | 'imagen' }[]
  stats: { total: number; submitted: number; approved: number }
}

/** Detalle de una entrega con las tareas (una por estudiante) que abarca. */
export interface AsignacionDetalleApi extends AsignacionApi {
  tasks: TareaApi[]
}

/** Parámetros de listado de asignaciones (`GET /assignments`). */
export type ListarAsignacionesParams = {
  pagina?: number
  limite?: number
}

/** Entregas (asignaciones) visibles para el usuario autenticado. */
export function listarAsignaciones(params: ListarAsignacionesParams = {}): Promise<AsignacionApi[]> {
  return listarTodo<AsignacionApi>('/assignments', params)
}

/** Detalle de una entrega con sus tareas. */
export function obtenerAsignacion(id: string): Promise<AsignacionDetalleApi> {
  return http.get<AsignacionDetalleApi>(`/assignments/${id}`).then((r) => r.data)
}

export function crearAsignacion(datos: DatosAsignacion): Promise<{ id: string }> {
  return http.post<{ id: string }>('/assignments', datos).then((r) => r.data)
}

export function actualizarAsignacion(id: string, datos: DatosAsignacion): Promise<void> {
  return http.patch(`/assignments/${id}`, datos).then(() => undefined)
}

export function eliminarAsignacion(id: string): Promise<void> {
  return http.delete(`/assignments/${id}`).then(() => undefined)
}

export function subirMaterialAsignacion(id: string, archivo: File): Promise<void> {
  const form = new FormData()
  form.append('file', archivo)
  return http.post(`/assignments/${id}/materials`, form).then(() => undefined)
}

export function eliminarMaterialAsignacion(id: string, materialId: string): Promise<void> {
  return http.delete(`/assignments/${id}/materials/${materialId}`).then(() => undefined)
}
