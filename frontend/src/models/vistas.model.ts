/**
 * Interfaces auxiliares de vistas y componentes que no representan un modelo de dominio.
 * Los modelos de dominio viven en `@/models/*.model`.
 */

import type { IconName } from '@/ui/icons'
import type { TimelineTone } from '@/models/ui.model'
import type { EstadoTesis } from '@/models/tesis.model'
import type { UserRole } from '@/models/usuario.model'

// ── AppShell ─────────────────────────────────────────────────

export interface NavLink {
  label: string
  icon: IconName
  to?: string
  badge?: number
  /** Si se indica, el enlace solo aparece para estos roles. */
  roles?: UserRole[]
}

export interface NavSection {
  title: string
  links: NavLink[]
}

// ── Designaciones ────────────────────────────────────────────

export interface Advisor {
  id: string
  name: string
  area: string
  load: number
  capacity: number
}

export interface PendingAdvisor {
  id: string
  code: string
  title: string
  student: string
  studentCode: string
  line: string
  registeredAt: string
}

export interface PendingJury {
  id: string
  code: string
  title: string
  student: string
  advisor: string
  /** Quien asesora la tesis no puede ser parte de su jurado. */
  advisorId: string
  progress: number
  since: string
  /** Línea y descripción del tema: con eso se eligen tribunales del área. */
  line: string
  description: string
  /** Etapa que espera la designación (el perfil o, si se reemplaza el tribunal, el proyecto). */
  stage: 'perfil' | 'proyecto'
}

// ── Panel del administrador ──────────────────────────────────

export interface StatTile {
  label: string
  value: string | number
  icon: IconName
  tone: 'primary' | 'accent' | 'success' | 'warning' | 'danger' | 'violet' | 'neutral'
  delta?: number
  deltaLabel?: string
  hint?: string
  /** El delta negativo es la buena noticia (tiempos de atención) */
  inverse?: boolean
}

export interface DefensaPanelApi {
  id: string
  startsAt: string
  mode: 'presencial' | 'virtual'
  place: string
  status: 'programada' | 'realizada'
  thesis: { id: string; code: string; title: string }
  student: { name: string }
  jury: { name: string }[]
  acta: { closed: boolean }
}

export type PendingKind = 'dictamen' | 'revision' | 'jurado' | 'programar'

export interface PendingItem {
  id: string
  code: string
  title: string
  student: string
  advisor: string
  status: EstadoTesis
  dueAt: string
  kind: PendingKind
}

// ── Cronograma ───────────────────────────────────────────────

export type DefenseStatus = 'programada' | 'realizada'
export type DefenseMode = 'presencial' | 'virtual'

export interface Defense {
  id: string
  code: string
  title: string
  student: string
  advisor: string
  at: string
  place: string
  mode: DefenseMode
  jury: string[]
  status: DefenseStatus
}

export interface ReadyToSchedule {
  id: string
  code: string
  title: string
  student: string
  advisor: string
}

export interface DefensaCronogramaApi {
  id: string
  startsAt: string
  mode: DefenseMode
  place: string
  status: DefenseStatus
  thesis: { id: string; code: string; title: string }
  student: { name: string }
  jury: { name: string }[]
}

export interface ScheduleItemApi {
  kind: 'reunion' | 'hito' | 'entrega' | 'sustentacion'
  title: string
  startsAt: string
}

// ── Reportes ─────────────────────────────────────────────────

export interface DefensaReporteApi {
  id: string
  startsAt: string
  status: 'programada' | 'realizada'
  thesis: { id: string }
  acta: { closed: boolean; finalScore: number | null; result: 'aprobado' | 'desaprobado' | null }
}

// ── Showcase ─────────────────────────────────────────────────

export interface ThesisRow {
  id: number
  codigo: string
  titulo: string
  estudiante: string
  asesor: string
  estado: EstadoTesis
  avance: number
  actualizado: string
}

// ── Registrar propuesta ──────────────────────────────────────

export interface UsuarioApi {
  id: string
  name: string
  email: string
  studentCode: string | null
  active?: boolean
}

// ── Sustentaciones (gestión) ─────────────────────────────────

export interface DefensaGestionApi {
  id: string
  startsAt: string
  mode: 'presencial' | 'virtual'
  place: string
  note: string
  status: 'programada' | 'realizada'
  rescheduleCount: number
  heldAt: string | null
  thesis: { id: string; code: string; title: string; status: string }
  student: { id: string; name: string }
  jury: { id: string; name: string }[]
  acta: {
    closed: boolean
    closedAt: string | null
    finalScore: number | null
    result: 'aprobado' | 'desaprobado' | null
    observations?: string
    gradedBy: { id: string; name: string } | null
  }
}

// ── Detalle de tesis ─────────────────────────────────────────

export interface SustentacionTesisApi {
  id: string
  startsAt: string
  mode: 'presencial' | 'virtual'
  place: string
  note: string
  status: 'programada' | 'realizada'
  rescheduleCount: number
  jury: { id: string; name: string }[]
  acta: {
    closed: boolean
    finalScore: number | null
    result: 'aprobado' | 'desaprobado' | null
    observations?: string
  }
}

// ── Importación de estudiantes ───────────────────────────────

export type RowStatus = 'valid' | 'invalid' | 'created' | 'partial' | 'failed'

export interface ResultRow {
  row: number
  name: string
  email: string
  carnet: string
  studentCode: string | null
  career: string | null
  mention: string | null
  advisor: { id: string; name: string } | null
  emailAdjusted: boolean
  status: RowStatus
  errors: string[]
}

export interface ImportResponse {
  dryRun: boolean
  summary: { total: number; valid: number; invalid: number; created: number; partial: number; failed: number }
  rows: ResultRow[]
}

// ── Usuarios ─────────────────────────────────────────────────

export type AccountStatus = 'activo' | 'inactivo' | 'pendiente'

export interface UserRow {
  id: string
  name: string
  email: string
  role: UserRole
  secondaryRoles: UserRole[]
  code: string | null
  area: string
  career: string | null
  mention: string | null
  status: AccountStatus
  load: number
  capacity: number | null
  lastAccess: string | null
  createdAt?: string | null
}

/** Usuario tal como lo devuelve `GET /users`. */
export interface UserApi {
  id: string
  name: string
  email: string
  role: UserRole
  /** Roles adicionales al principal (el usuario elige con cuál ingresar). */
  extraRoles?: UserRole[]
  studentCode: string | null
  area: string | null
  career?: string | null
  mention?: string | null
  active: boolean
  createdAt?: string
  /** null: pre-registrado por el administrador, aún no ingresó. */
  firebaseUid?: string | null
  lastAccessAt: string | null
}

/** Solo lo que hace falta de `GET /theses` para contar la carga de cada persona. */
export interface ThesisLite {
  id: string
  code: string
  title: string
  status: EstadoTesis
  student: { id: string }
  tutors: { id: string; role: string }[]
  jury: { id: string; role: string }[]
}

export interface UserPatch {
  name?: string
  /** Solo mientras la cuenta no haya iniciado sesión. */
  email?: string
  role?: UserRole
  extraRoles?: UserRole[]
  active?: boolean
  studentCode?: string
  area?: string
  /** `null` quita la carrera o la mención. */
  career?: string | null
  mention?: string | null
}

// ── Lista de tesis ───────────────────────────────────────────

export interface TesisRow {
  id: string
  code: string
  title: string
  line: string
  modality: 'Tesis' | 'Trabajo de investigación' | 'Suficiencia profesional'
  status: EstadoTesis
  student: string
  studentCode: string
  advisor: string | null
  progress: number
  openObservations: number
  updatedAt: string
}

// ── Historial ────────────────────────────────────────────────

export interface FraseHistorial {
  title: string
  description?: string
  icon: IconName
  tone: TimelineTone
}
