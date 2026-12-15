/**
 * Interfaces auxiliares de vistas y componentes que no representan un modelo de dominio.
 * Los modelos de dominio viven en `@/models/*.model`.
 */

import type { IconName } from '@/ui/icons'
import type { TimelineTone } from '@/models/ui.model'
import type { EstadoTesis } from '@/models/tesis.model'
import type { RolUsuario } from '@/models/usuario.model'

// ── AppShell ─────────────────────────────────────────────────

export interface NavLink {
  label: string
  icon: IconName
  to?: string
  badge?: number
  /** Si se indica, el enlace solo aparece para estos roles. */
  roles?: RolUsuario[]
}

export interface NavSection {
  title: string
  links: NavLink[]
}

// ── Designaciones ────────────────────────────────────────────

export interface AsesorCarga {
  id: string
  name: string
  area: string
  load: number
  capacity: number
}

export interface AsesorPendiente {
  id: string
  code: string
  title: string
  student: string
  studentCode: string
  line: string
  registradoEn: string
}

export interface JuradoPendiente {
  id: string
  code: string
  title: string
  student: string
  advisor: string
  /** Quien asesora la tesis no puede ser parte de su jurado. */
  asesorId: string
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
  iniciaEn: string
  modalidad: 'presencial' | 'virtual'
  lugar: string
  estado: 'programada' | 'realizada'
  tesis: { id: string; codigo: string; titulo: string }
  estudiante: { nombre: string }
  jurado: { nombre: string }[]
  acta: { cerrada: boolean }
}

export type TipoPendiente = 'dictamen' | 'revision' | 'jurado' | 'programar'

export interface ElementoPendiente {
  id: string
  code: string
  title: string
  student: string
  advisor: string
  status: EstadoTesis
  dueAt: string
  kind: TipoPendiente
}

// ── Cronograma ───────────────────────────────────────────────

export type EstadoDefensa = 'programada' | 'realizada'
export type ModalidadDefensa = 'presencial' | 'virtual'

export interface DefensaFila {
  id: string
  code: string
  title: string
  student: string
  advisor: string
  at: string
  place: string
  mode: ModalidadDefensa
  jury: string[]
  status: EstadoDefensa
}

export interface ListoParaProgramar {
  id: string
  code: string
  title: string
  student: string
  advisor: string
}

export interface DefensaCronogramaApi {
  id: string
  iniciaEn: string
  modalidad: ModalidadDefensa
  lugar: string
  estado: EstadoDefensa
  tesis: { id: string; codigo: string; titulo: string }
  estudiante: { nombre: string }
  jurado: { nombre: string }[]
}

export interface ElementoCronogramaApi {
  tipo: 'reunion' | 'hito' | 'entrega' | 'sustentacion'
  titulo: string
  iniciaEn: string
}

// ── Reportes ─────────────────────────────────────────────────

export interface DefensaReporteApi {
  id: string
  iniciaEn: string
  estado: 'programada' | 'realizada'
  tesis: { id: string }
  acta: { cerrada: boolean; notaFinal: number | null; resultado: 'aprobado' | 'desaprobado' | null }
}

// ── Showcase ─────────────────────────────────────────────────

export interface FilaTesisPanel {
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
  nombre: string
  correo: string
  codigoEstudiante: string | null
  activo?: boolean
}

// ── Sustentaciones (gestión) ─────────────────────────────────

export interface DefensaGestionApi {
  id: string
  iniciaEn: string
  modalidad: 'presencial' | 'virtual'
  lugar: string
  anotacion: string
  estado: 'programada' | 'realizada'
  cantidadReprogramaciones: number
  realizadaEn: string | null
  tesis: { id: string; codigo: string; titulo: string; estado: string }
  estudiante: { id: string; nombre: string }
  jurado: { id: string; nombre: string }[]
  acta: {
    cerrada: boolean
    cerradaEn: string | null
    notaFinal: number | null
    resultado: 'aprobado' | 'desaprobado' | null
    observaciones?: string
    calificadaPor: { id: string; nombre: string } | null
  }
}

// ── Detalle de tesis ─────────────────────────────────────────

export interface SustentacionTesisApi {
  id: string
  iniciaEn: string
  modalidad: 'presencial' | 'virtual'
  lugar: string
  anotacion: string
  estado: 'programada' | 'realizada'
  cantidadReprogramaciones: number
  jurado: { id: string; nombre: string }[]
  acta: {
    cerrada: boolean
    notaFinal: number | null
    resultado: 'aprobado' | 'desaprobado' | null
    observaciones?: string
  }
}

// ── Importación de estudiantes ───────────────────────────────

export type EstadoFila = 'valida' | 'invalida' | 'creada' | 'parcial' | 'fallida'

export interface FilaResultado {
  fila: number
  nombre: string
  correo: string
  carnet: string
  codigoEstudiante: string | null
  carrera: string | null
  mencion: string | null
  asesor: { id: string; nombre: string } | null
  emailAdjusted: boolean
  estado: EstadoFila
  errores: string[]
}

export interface RespuestaImportacion {
  soloValidar: boolean
  resumen: { total: number; validas: number; invalidas: number; creadas: number; parciales: number; fallidas: number }
  filas: FilaResultado[]
}

// ── Usuarios ─────────────────────────────────────────────────

export type EstadoCuenta = 'activo' | 'inactivo' | 'pendiente'

export interface FilaUsuario {
  id: string
  name: string
  email: string
  role: RolUsuario
  rolesSecundarios: RolUsuario[]
  code: string | null
  area: string
  career: string | null
  mention: string | null
  status: EstadoCuenta
  load: number
  capacity: number | null
  lastAccess: string | null
  createdAt?: string | null
}

/** Usuario tal como lo devuelve `GET /users`. */
export interface UsuarioDetalleApi {
  id: string
  nombre: string
  correo: string
  rol: RolUsuario
  /** Roles adicionales al principal (el usuario elige con cuál ingresar). */
  rolesExtra?: RolUsuario[]
  codigoEstudiante: string | null
  area: string | null
  carrera?: string | null
  mencion?: string | null
  activo: boolean
  creadoEn?: string
  /** null: pre-registrado por el administrador, aún no ingresó. */
  uidFirebase?: string | null
  ultimoAccesoEn: string | null
}

/** Solo lo que hace falta de `GET /theses` para contar la carga de cada persona. */
export interface TesisResumenApi {
  id: string
  codigo: string
  titulo: string
  estado: EstadoTesis
  estudiante: { id: string }
  tutores: { id: string; rol: string }[]
  jurado: { id: string; rol: string }[]
}

export interface CambiosUsuario {
  nombre?: string
  /** Solo mientras la cuenta no haya iniciado sesión. */
  correo?: string
  rol?: RolUsuario
  rolesExtra?: RolUsuario[]
  activo?: boolean
  codigoEstudiante?: string
  area?: string
  /** `null` quita la carrera o la mención. */
  carrera?: string | null
  mencion?: string | null
}

// ── Lista de tesis ───────────────────────────────────────────

export interface FilaTesis {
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
