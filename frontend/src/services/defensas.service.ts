import { http, listarTodo } from '@/services/http'
import type { DefensaGestionApi, SustentacionTesisApi } from '@/models/vistas.model'

export interface FiltrosDefensa {
  estado?: 'programada' | 'realizada'
  tesisId?: string
  juryMember?: string
  desde?: string
  hasta?: string
}

export function listarDefensasGestion(filtros: FiltrosDefensa = {}): Promise<DefensaGestionApi[]> {
  return listarTodo<DefensaGestionApi>('/defenses', { ...filtros })
}

/** Defensas programadas de una tesis concreta. */
export function listarDefensasDeTesis(tesisId: string): Promise<SustentacionTesisApi[]> {
  return http
    .get<{ data: SustentacionTesisApi[] }>('/defenses', {
      params: { tesisId, limite: 100 },
    })
    .then((r) => r.data.data)
}

/** Detalle de una defensa: gestión, acta o seguimiento. */
export function obtenerDefensa(id: string): Promise<DefensaGestionApi> {
  return http.get<DefensaGestionApi>(`/defenses/${id}`).then((r) => r.data)
}

export interface DatosDefensa {
  startsAt: string
  mode: 'presencial' | 'virtual'
  place: string
  note: string
}

export function programarDefensa(datos: {
  thesisId: string
  startsAt: string
  mode: 'presencial' | 'virtual'
  place: string
  note?: string
}): Promise<void> {
  return http.post('/defenses', datos).then(() => undefined)
}

export function reprogramarDefensa(id: string, datos: DatosDefensa): Promise<DefensaGestionApi> {
  return http.patch<DefensaGestionApi>(`/defenses/${id}`, datos).then((r) => r.data)
}

export function cancelarDefensa(id: string): Promise<void> {
  return http.delete(`/defenses/${id}`).then(() => undefined)
}

/** Registra la calificación final (0–100) de la defensa y cierra el acta. */
export function calificarDefensaGestion(id: string, nota: number, observaciones?: string): Promise<DefensaGestionApi> {
  const body: { score: number; observations?: string } = { score: nota }
  if (observaciones) body.observations = observaciones
  return http.put<DefensaGestionApi>(`/defenses/${id}/score`, body).then((r) => r.data)
}

export function marcarDefensaRealizada(id: string): Promise<DefensaGestionApi> {
  return http.post<DefensaGestionApi>(`/defenses/${id}/hold`).then((r) => r.data)
}
