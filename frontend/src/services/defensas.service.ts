import { http, listarTodo } from '@/services/http'
import type { DefensaGestionApi, SustentacionTesisApi } from '@/models/vistas.model'

export interface FiltrosDefensa {
  estado?: 'programada' | 'realizada'
  tesisId?: string
  juradoId?: string
  desde?: string
  hasta?: string
}

export function listarDefensasGestion(filtros: FiltrosDefensa = {}): Promise<DefensaGestionApi[]> {
  return listarTodo<DefensaGestionApi>('/defensas', { ...filtros })
}

/** Defensas programadas de una tesis concreta. */
export function listarDefensasDeTesis(tesisId: string): Promise<SustentacionTesisApi[]> {
  return http
    .get<{ datos: SustentacionTesisApi[] }>('/defensas', {
      params: { tesisId, limite: 100 },
    })
    .then((r) => r.data.datos)
}

/** Detalle de una defensa: gestión, acta o seguimiento. */
export function obtenerDefensa(id: string): Promise<DefensaGestionApi> {
  return http.get<DefensaGestionApi>(`/defensas/${id}`).then((r) => r.data)
}

export interface DatosDefensa {
  iniciaEn: string
  modalidad: 'presencial' | 'virtual'
  lugar: string
  anotacion: string
}

export function programarDefensa(datos: {
  tesisId: string
  iniciaEn: string
  modalidad: 'presencial' | 'virtual'
  lugar: string
  anotacion?: string
}): Promise<void> {
  return http.post('/defensas', datos).then(() => undefined)
}

export function reprogramarDefensa(id: string, datos: DatosDefensa): Promise<DefensaGestionApi> {
  return http.patch<DefensaGestionApi>(`/defensas/${id}`, datos).then((r) => r.data)
}

export function cancelarDefensa(id: string): Promise<void> {
  return http.delete(`/defensas/${id}`).then(() => undefined)
}

/** Registra la calificación final (0–100) de la defensa y cierra el acta. */
export function calificarDefensaGestion(id: string, nota: number, observaciones?: string): Promise<DefensaGestionApi> {
  const body: { nota: number; observaciones?: string } = { nota }
  if (observaciones) body.observaciones = observaciones
  return http.put<DefensaGestionApi>(`/defensas/${id}/nota`, body).then((r) => r.data)
}

export function marcarDefensaRealizada(id: string): Promise<DefensaGestionApi> {
  return http.post<DefensaGestionApi>(`/defensas/${id}/realizar`).then((r) => r.data)
}
