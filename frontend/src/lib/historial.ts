import { roleMeta, thesisStatusMeta, type IconName, type ThesisStatus, type TimelineItem, type TimelineTone, type UserRole } from '@/ui'

/** Cambio de un campo tal como lo registra la auditoría. */
export interface CambioApi {
  from: unknown
  to: unknown
}

/** Entrada del historial (`GET /theses/:id/history` y `GET /audit`). */
export interface AuditoriaApi {
  id: string
  at: string
  entity: string
  entityId: string
  thesisId: string | null
  action: 'create' | 'update' | 'delete'
  actor: { id: string; name: string; role: UserRole } | null
  changes: Record<string, CambioApi>
}

/** Nombre legible de cada tabla auditada. */
export const entidadLabel: Record<string, string> = {
  theses: 'Tesis',
  thesis_tutors: 'Tutores',
  jury_members: 'Jurado',
  tasks: 'Tareas',
  assignments: 'Entregas',
  assignment_materials: 'Materiales de ayuda',
  submissions: 'Archivos entregados',
  reviews: 'Revisiones',
  observations: 'Observaciones',
  thesis_reports: 'Informe final',
  evaluations: 'Evaluaciones',
  evaluation_observations: 'Observaciones del jurado',
  defenses: 'Sustentaciones',
  defense_scores: 'Notas del acta',
  events: 'Cronograma',
  users: 'Usuarios',
  research_lines: 'Líneas de investigación',
  academic_periods: 'Periodos académicos',
}

export const accionLabel: Record<AuditoriaApi['action'], string> = {
  create: 'Alta',
  update: 'Cambio',
  delete: 'Baja',
}

const cargos: Record<string, string> = {
  asesor: 'Asesor principal',
  coasesor: 'Co-asesor',
  metodologo: 'Metodólogo',
  presidente: 'Presidente',
  secretario: 'Secretario',
  vocal: 'Vocal',
}
const cargo = (v: unknown) => cargos[String(v)] ?? texto(v)
const estado = (v: unknown) => thesisStatusMeta[v as ThesisStatus]?.label ?? String(v)
const texto = (v: unknown) => (v === null || v === undefined || v === '' ? '—' : String(v))

/** Resumen de los campos cambiados («Campo: antes → después»), para la vista genérica. */
export function resumenCambios(changes: Record<string, CambioApi>, max = 3): string {
  const partes = Object.entries(changes).map(([campo, c]) =>
    c.from === null ? `${campo}: ${texto(c.to)}` : c.to === null ? `${campo}: ${texto(c.from)} (quitado)` : `${campo}: ${texto(c.from)} → ${texto(c.to)}`,
  )
  const extra = partes.length > max ? ` y ${partes.length - max} más` : ''
  return partes.slice(0, max).join(' · ') + extra
}

interface Frase {
  title: string
  description?: string
  icon: IconName
  tone: TimelineTone
}

/** Frase legible para una entrada del historial de una tesis. */
function frase(e: AuditoriaApi): Frase {
  const c = e.changes
  const to = (campo: string) => c[campo]?.to
  switch (e.entity) {
    case 'theses':
      if (e.action === 'create') return { title: 'Expediente registrado', description: texto(to('title')), icon: 'folder', tone: 'primary' }
      if (c.status) {
        return {
          title: `Estado: ${estado(c.status.from)} → ${estado(c.status.to)}`,
          icon: thesisStatusMeta[c.status.to as ThesisStatus]?.icon ?? 'workflow',
          tone: 'accent',
        }
      }
      return { title: 'Datos de la tesis actualizados', description: resumenCambios(c), icon: 'pencil', tone: 'neutral' }
    case 'thesis_tutors':
      if (e.action === 'delete') return { title: 'Tutor retirado', icon: 'user-check', tone: 'warning' }
      return { title: e.action === 'create' ? 'Tutor asignado' : 'Rol de tutor cambiado', description: cargo(to('role')), icon: 'user-check', tone: 'primary' }
    case 'jury_members':
      if (e.action === 'delete') return { title: 'Miembro del jurado retirado', icon: 'scale', tone: 'warning' }
      return { title: 'Jurado designado', description: cargo(to('role')), icon: 'scale', tone: 'primary' }
    case 'tasks':
      if (e.action === 'create') return { title: 'Tarea asignada', icon: 'clipboard-list', tone: 'neutral' }
      if (c.status) return { title: `Tarea: ${texto(c.status.to)}`, icon: 'clipboard-list', tone: 'neutral' }
      return { title: 'Tarea actualizada', icon: 'clipboard-list', tone: 'neutral' }
    case 'submissions':
      return { title: 'Archivo entregado', description: texto(to('originalName')), icon: 'upload', tone: 'accent' }
    case 'reviews':
      return {
        title: to('decision') === 'aprobado' ? 'Entrega aprobada' : 'Entrega observada',
        description: texto(to('comment')) === '—' ? undefined : texto(to('comment')),
        icon: to('decision') === 'aprobado' ? 'check-circle' : 'alert-triangle',
        tone: to('decision') === 'aprobado' ? 'success' : 'warning',
      }
    case 'observations':
      if (c.resolved?.to === true) return { title: 'Observación levantada', icon: 'check-circle', tone: 'success' }
      return { title: 'Observación registrada', description: texto(to('detail')), icon: 'message-square', tone: 'warning' }
    case 'thesis_reports':
      return { title: `Informe final v${texto(to('version'))}`, description: texto(to('originalName')), icon: 'file-text', tone: 'primary' }
    case 'evaluations':
      if (c.verdict?.to) return { title: `Dictamen del jurado: ${texto(c.verdict.to)}`, icon: 'award', tone: 'primary' }
      return { title: 'Evaluación del jurado actualizada', icon: 'scale', tone: 'neutral' }
    case 'defenses':
      if (e.action === 'create') return { title: 'Sustentación programada', description: texto(to('place')), icon: 'calendar-check', tone: 'accent' }
      if (e.action === 'delete') return { title: 'Sustentación cancelada', icon: 'calendar', tone: 'danger' }
      if (c.closedAt?.to) return { title: 'Acta cerrada', description: texto(to('result')), icon: 'award', tone: 'success' }
      if (c.status?.to === 'realizada') return { title: 'Sustentación realizada', icon: 'calendar-check', tone: 'accent' }
      return { title: 'Sustentación reprogramada', description: resumenCambios(c), icon: 'calendar', tone: 'accent' }
    case 'events':
      return { title: `Cronograma: ${texto(to('title') ?? c.title?.from)}`, icon: 'calendar', tone: 'neutral' }
    default:
      return {
        title: `${entidadLabel[e.entity] ?? e.entity}: ${accionLabel[e.action].toLowerCase()}`,
        description: resumenCambios(c),
        icon: 'history',
        tone: 'neutral',
      }
  }
}

/** Convierte el historial de la API en elementos de línea de tiempo. */
export function aLineaDeTiempo(items: AuditoriaApi[]): TimelineItem[] {
  return items.map((e) => ({
    id: e.id,
    ...frase(e),
    date: e.at,
    actor: e.actor?.name ?? 'Sistema',
    actorRole: e.actor ? roleMeta[e.actor.role]?.label : undefined,
  }))
}
