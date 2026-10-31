import type { IconName } from './icons'
import type { BadgeTone } from './types'

/** Estados del flujo de una tesis. */
export type ThesisStatus =
  | 'propuesta'
  | 'observada'
  | 'tema_aprobado'
  | 'en_desarrollo'
  | 'en_revision'
  | 'jurado'
  | 'sustentacion'
  | 'aprobada'
  | 'desaprobada'
  | 'archivada'

export interface StatusMeta {
  label: string
  tone: BadgeTone
  icon: IconName
  /** Descripción corta para tooltips y líneas de tiempo */
  hint: string
}

export const thesisStatusMeta: Record<ThesisStatus, StatusMeta> = {
  propuesta: {
    label: 'Propuesta',
    tone: 'neutral',
    icon: 'file-text',
    hint: 'Registrada, a la espera de revisión del tema',
  },
  observada: {
    label: 'Observada',
    tone: 'warning',
    icon: 'alert-triangle',
    hint: 'Con observaciones por levantar',
  },
  tema_aprobado: {
    label: 'Tema aprobado',
    tone: 'info',
    icon: 'check-circle',
    hint: 'Tema y asesor aprobados por coordinación',
  },
  en_desarrollo: {
    label: 'En desarrollo',
    tone: 'accent',
    icon: 'workflow',
    hint: 'Ejecución del plan de tesis con seguimiento del asesor',
  },
  en_revision: {
    label: 'En revisión',
    tone: 'warning',
    icon: 'eye',
    hint: 'Informe final en revisión',
  },
  jurado: {
    label: 'Con jurado',
    tone: 'violet',
    icon: 'scale',
    hint: 'Jurado designado, en evaluación del informe',
  },
  sustentacion: {
    label: 'Sustentación',
    tone: 'teal',
    icon: 'calendar-check',
    hint: 'Sustentación programada',
  },
  aprobada: {
    label: 'Aprobada',
    tone: 'success',
    icon: 'award',
    hint: 'Sustentada y aprobada por el jurado',
  },
  desaprobada: {
    label: 'Desaprobada',
    tone: 'danger',
    icon: 'x-circle',
    hint: 'Desaprobada por el jurado',
  },
  archivada: {
    label: 'Archivada',
    tone: 'outline',
    icon: 'archive',
    hint: 'Expediente cerrado y archivado',
  },
}

/** Orden canónico del flujo, para steppers y filtros. */
export const thesisFlow: ThesisStatus[] = [
  'propuesta',
  'tema_aprobado',
  'en_desarrollo',
  'en_revision',
  'jurado',
  'sustentacion',
  'aprobada',
]

/** Roles del sistema. */
export type UserRole = 'estudiante' | 'asesor' | 'jurado' | 'coordinador' | 'administrador'

export interface RoleMeta {
  label: string
  tone: BadgeTone
  icon: IconName
}

export const roleMeta: Record<UserRole, RoleMeta> = {
  estudiante: { label: 'Estudiante', tone: 'accent', icon: 'graduation-cap' },
  asesor: { label: 'Asesor', tone: 'primary', icon: 'user-check' },
  jurado: { label: 'Jurado', tone: 'violet', icon: 'scale' },
  coordinador: { label: 'Coordinador', tone: 'teal', icon: 'clipboard-list' },
  administrador: { label: 'Administrador', tone: 'danger', icon: 'shield-check' },
}
