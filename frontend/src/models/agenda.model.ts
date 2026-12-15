export type AgendaTipo = 'reunion' | 'hito' | 'entrega' | 'sustentacion'

/** Elemento del cronograma personal tal como lo devuelve `GET /schedule`. */
export interface AgendaItemApi {
  id: string
  tipo: AgendaTipo
  titulo: string
  detalle: string
  iniciaEn: string
  lugar: string | null
  tesis: { id: string; codigo: string; nombreEstudiante: string } | null
  ref: { tipo: 'evento' | 'tarea' | 'asignacion' | 'defensa'; id: string }
  /** Solo en los eventos guardados (reuniones e hitos). */
  creadoPor?: { id: string; nombre: string } | null
}

/** Parámetros de rango del cronograma personal (`GET /schedule`). */
export type ListarAgendaParams = {
  desde?: string
  hasta?: string
}
