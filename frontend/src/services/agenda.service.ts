import { http } from '@/services/http'
import { rangoAgenda } from '@/lib/agenda'
import type { AgendaItemApi } from '@/models/agenda.model'

/** Reuniones, hitos, entregas y defensas del rango indicado. */
export function listarAgenda(params: Record<string, unknown> = rangoAgenda()): Promise<AgendaItemApi[]> {
  return http.get<{ data: AgendaItemApi[] }>('/schedule', { params }).then((r) => r.data.data)
}
