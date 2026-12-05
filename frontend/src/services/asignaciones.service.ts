import { http } from '@/services/http'

export interface DatosAsignacion {
  title: string
  description: string
  dueAt: string
  thesisIds: string[]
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
