import type { BadgeTone, IconName } from '@/ui'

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

export const agendaTipoMeta: Record<AgendaTipo, { label: string; tone: BadgeTone; icon: IconName }> = {
  reunion: { label: 'Reunión', tone: 'teal', icon: 'users' },
  hito: { label: 'Hito', tone: 'violet', icon: 'flag' },
  entrega: { label: 'Entrega', tone: 'accent', icon: 'upload' },
  sustentacion: { label: 'Sustentación', tone: 'primary', icon: 'calendar-check' },
}

const DIA = 86_400_000

/** Rango por defecto de la agenda: un mes atrás y cuatro adelante. */
export function rangoAgenda() {
  return {
    from: new Date(Date.now() - 30 * DIA).toISOString(),
    to: new Date(Date.now() + 120 * DIA).toISOString(),
  }
}
