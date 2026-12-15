import { http } from '@/services/http'
import { rangoAgenda } from '@/lib/agenda'
import type { AgendaItemApi, ListarAgendaParams } from '@/models/agenda.model'

/** Reuniones, hitos, entregas y defensas del rango indicado. */
export function listarAgenda(params: ListarAgendaParams = rangoAgenda()): Promise<AgendaItemApi[]> {
  return http.get<{ datos: AgendaItemApi[] }>('/cronograma', { params }).then((r) => r.data.datos)
}
