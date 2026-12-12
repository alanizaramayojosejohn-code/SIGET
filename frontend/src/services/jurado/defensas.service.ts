import { http, listarTodo } from '@/services/http'
import type { SustentacionApi } from '@/models/jurado.model'

/** Defensas de la institución (el store filtra las del jurado con sesión). */
export function listarDefensas(): Promise<SustentacionApi[]> {
  return listarTodo<SustentacionApi>('/defenses')
}

export function guardarNotaActa(id: string, nota: number, observations?: string): Promise<void> {
  const body: { score: number; observations?: string } = { score: nota }
  if (observations !== undefined) body.observations = observations
  return http.put(`/defenses/${id}/score`, body).then(() => undefined)
}

export function cerrarActa(id: string): Promise<SustentacionApi> {
  return http.post<SustentacionApi>(`/defenses/${id}/close`).then((r) => r.data)
}

/** El presidente da la defensa por realizada para que el jurado pueda calificar. */
export function marcarRealizada(id: string): Promise<SustentacionApi> {
  return http.post<SustentacionApi>(`/defenses/${id}/hold`).then((r) => r.data)
}
