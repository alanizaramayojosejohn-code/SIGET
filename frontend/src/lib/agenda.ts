import type { IconName } from '@/ui/icons'
import type { BadgeTone } from '@/models/ui.model'
import type { AgendaTipo } from '@/models/agenda.model'

export type { AgendaItemApi, AgendaTipo } from '@/models/agenda.model'

export const agendaTipoMeta: Record<AgendaTipo, { label: string; tone: BadgeTone; icon: IconName }> = {
  reunion: { label: 'Reunión', tone: 'teal', icon: 'users' },
  hito: { label: 'Hito', tone: 'violet', icon: 'flag' },
  entrega: { label: 'Entrega', tone: 'accent', icon: 'upload' },
  sustentacion: { label: 'Defensa', tone: 'primary', icon: 'calendar-check' },
}

const DIA = 86_400_000

/** Rango por defecto de la agenda: un mes atrás y cuatro adelante. */
export function rangoAgenda() {
  return {
    desde: new Date(Date.now() - 30 * DIA).toISOString(),
    hasta: new Date(Date.now() + 120 * DIA).toISOString(),
  }
}
