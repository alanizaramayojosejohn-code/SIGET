export type AgendaTipo = 'reunion' | 'hito' | 'entrega' | 'sustentacion'

/** Elemento del cronograma personal tal como lo devuelve `GET /schedule`. */
export interface AgendaItemApi {
  id: string
  kind: AgendaTipo
  title: string
  detail: string
  startsAt: string
  location: string | null
  thesis: { id: string; code: string; studentName: string } | null
  ref: { type: 'event' | 'task' | 'assignment' | 'defense'; id: string }
  /** Solo en los eventos guardados (reuniones e hitos). */
  createdBy?: { id: string; name: string } | null
}

/** Parámetros de rango del cronograma personal (`GET /schedule`). */
export type ListarAgendaParams = {
  desde?: string
  hasta?: string
}
