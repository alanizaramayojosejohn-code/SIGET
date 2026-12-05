import { http } from '@/services/http'
import type { AgendaTipo } from '@/models/agenda.model'

export interface DatosEvento {
  title: string
  detail: string
  startsAt: string
  location?: string
  kind?: AgendaTipo
  thesisId?: string | number | null
}

export function crearEvento(datos: DatosEvento): Promise<void> {
  return http.post('/events', datos).then(() => undefined)
}

export function actualizarEvento(id: string, datos: Partial<DatosEvento>): Promise<void> {
  return http.patch(`/events/${id}`, datos).then(() => undefined)
}

export function eliminarEvento(id: string): Promise<void> {
  return http.delete(`/events/${id}`).then(() => undefined)
}
