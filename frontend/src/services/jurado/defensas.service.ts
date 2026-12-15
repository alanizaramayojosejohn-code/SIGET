import { http, listarTodo } from '@/services/http'
import type { SustentacionApi } from '@/models/jurado.model'

/** Defensas de la institución (el store filtra las del jurado con sesión). */
export function listarDefensas(): Promise<SustentacionApi[]> {
  return listarTodo<SustentacionApi>('/defenses')
}

/** Registra la calificación final (0–100) de la defensa y cierra el acta. */
export function calificarDefensa(id: string, nota: number, observations?: string): Promise<SustentacionApi> {
  const body: { score: number; observations?: string } = { score: nota }
  if (observations) body.observations = observations
  return http.put<SustentacionApi>(`/defenses/${id}/score`, body).then((r) => r.data)
}

/** Un miembro del tribunal da la defensa por realizada para poder calificarla. */
export function marcarRealizada(id: string): Promise<SustentacionApi> {
  return http.post<SustentacionApi>(`/defenses/${id}/hold`).then((r) => r.data)
}
