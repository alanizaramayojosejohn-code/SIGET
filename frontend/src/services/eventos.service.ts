import { http } from '@/services/http'
import type { AgendaTipo } from '@/models/agenda.model'

export interface DatosEvento {
  titulo: string
  detalle: string
  iniciaEn: string
  lugar?: string
  tipo?: AgendaTipo
  tesisId?: string | number | null
}

export function crearEvento(datos: DatosEvento): Promise<void> {
  return http.post('/eventos', datos).then(() => undefined)
}

export function actualizarEvento(id: string, datos: Partial<DatosEvento>): Promise<void> {
  return http.patch(`/eventos/${id}`, datos).then(() => undefined)
}

export function eliminarEvento(id: string): Promise<void> {
  return http.delete(`/eventos/${id}`).then(() => undefined)
}
