import { http, listarTodo } from '@/services/http'
import type { DefensaGestionApi, SustentacionTesisApi } from '@/models/vistas.model'

export function listarDefensasGestion(): Promise<DefensaGestionApi[]> {
  return listarTodo<DefensaGestionApi>('/defenses')
}

/** Defensas programadas de una tesis concreta. */
export function listarDefensasDeTesis(tesisId: string): Promise<SustentacionTesisApi[]> {
  return http
    .get<{ data: SustentacionTesisApi[] }>('/defenses', {
      params: { thesisId: tesisId, limit: 100 },
    })
    .then((r) => r.data.data)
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

/** Coordinación cierra el acta cuando todo el jurado registró su nota. */
export function cerrarActaDefensa(id: string): Promise<DefensaGestionApi> {
  return http.post<DefensaGestionApi>(`/defenses/${id}/close`).then((r) => r.data)
}

export function marcarDefensaRealizada(id: string): Promise<DefensaGestionApi> {
  return http.post<DefensaGestionApi>(`/defenses/${id}/hold`).then((r) => r.data)
}
