import { http, listarTodo } from '@/services/http'
import type { SustentacionApi } from '@/models/jurado.model'

/** Defensas de la institución (el store filtra las del jurado con sesión). */
export function listarDefensas(): Promise<SustentacionApi[]> {
  return listarTodo<SustentacionApi>('/defensas')
}

/** Registra la calificación final (0–100) de la defensa y cierra el acta. */
export function calificarDefensa(id: string, nota: number, observaciones?: string): Promise<SustentacionApi> {
  const body: { nota: number; observaciones?: string } = { nota }
  if (observaciones) body.observaciones = observaciones
  return http.put<SustentacionApi>(`/defensas/${id}/nota`, body).then((r) => r.data)
}

/** Un miembro del tribunal da la defensa por realizada para poder calificarla. */
export function marcarRealizada(id: string): Promise<SustentacionApi> {
  return http.post<SustentacionApi>(`/defensas/${id}/realizar`).then((r) => r.data)
}
