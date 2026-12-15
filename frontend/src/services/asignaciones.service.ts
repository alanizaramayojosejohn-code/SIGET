import { http, listarTodo } from '@/services/http'
import type { TareaApi } from '@/models/tarea.model'

export interface DatosAsignacion {
  titulo: string
  descripcion: string
  venceEn: string
  tesisIds: string[]
}

/** Entrega (asignación) que el docente crea y asigna a los estudiantes de sus tesis. */
export interface AsignacionApi {
  id: string
  titulo: string
  descripcion: string
  venceEn: string
  creadoEn: string
  creadoPor: { id: string; nombre: string }
  materiales: { id: string; nombreOriginal: string; tipoMime: string; tipo: 'documento' | 'imagen' }[]
  estadisticas: { total: number; entregadas: number; aprobadas: number }
}

/** Detalle de una entrega con las tareas (una por estudiante) que abarca. */
export interface AsignacionDetalleApi extends AsignacionApi {
  tareas: TareaApi[]
}

/** Parámetros de listado de asignaciones (`GET /asignaciones`). */
export type ListarAsignacionesParams = {
  pagina?: number
  limite?: number
}

/** Entregas (asignaciones) visibles para el usuario autenticado. */
export function listarAsignaciones(params: ListarAsignacionesParams = {}): Promise<AsignacionApi[]> {
  return listarTodo<AsignacionApi>('/asignaciones', params)
}

/** Detalle de una entrega con sus tareas. */
export function obtenerAsignacion(id: string): Promise<AsignacionDetalleApi> {
  return http.get<AsignacionDetalleApi>(`/asignaciones/${id}`).then((r) => r.data)
}

export function crearAsignacion(datos: DatosAsignacion): Promise<{ id: string }> {
  return http.post<{ id: string }>('/asignaciones', datos).then((r) => r.data)
}

export function actualizarAsignacion(id: string, datos: DatosAsignacion): Promise<void> {
  return http.patch(`/asignaciones/${id}`, datos).then(() => undefined)
}

export function eliminarAsignacion(id: string): Promise<void> {
  return http.delete(`/asignaciones/${id}`).then(() => undefined)
}

export function subirMaterialAsignacion(id: string, archivo: File): Promise<void> {
  const form = new FormData()
  form.append('file', archivo)
  return http.post(`/asignaciones/${id}/materiales`, form).then(() => undefined)
}

export function eliminarMaterialAsignacion(id: string, materialId: string): Promise<void> {
  return http.delete(`/asignaciones/${id}/materiales/${materialId}`).then(() => undefined)
}
