import type { RouteLocationRaw } from 'vue-router'
import type { IconName } from '@/ui/icons'

/** Tonos semánticos compartidos por insignias, alertas y resaltados. */
export type BadgeTone =
  | 'neutral'
  | 'primary'
  | 'accent'
  | 'success'
  | 'warning'
  | 'danger'
  | 'info'
  | 'violet'
  | 'teal'
  | 'outline'

export type ButtonVariant =
  | 'primary'
  | 'secondary'
  | 'outline'
  | 'ghost'
  | 'soft'
  | 'danger'
  | 'danger-soft'
  | 'success'
  | 'link'

export type ButtonSize = 'xs' | 'sm' | 'md' | 'lg'
export type ControlSize = 'sm' | 'md' | 'lg'

export interface SelectOption {
  value: string | number
  label: string
  disabled?: boolean
}

export interface RadioOption {
  value: string | number
  label: string
  hint?: string
  icon?: IconName
  disabled?: boolean
}

export interface DropdownItem {
  label?: string
  icon?: IconName
  /** Separador horizontal; ignora el resto de campos */
  divider?: boolean
  /** Encabezado de grupo no interactivo */
  header?: string
  danger?: boolean
  disabled?: boolean
  /** Marca visual de selección */
  active?: boolean
  value?: string | number
}

export interface TabItem {
  value: string
  label: string
  icon?: IconName
  /** Contador que se muestra a la derecha de la etiqueta */
  count?: number
  disabled?: boolean
}

export interface TableColumn {
  key: string
  label: string
  align?: 'left' | 'center' | 'right'
  /** Ancho CSS de la columna, p. ej. '12rem' o '15%' */
  width?: string
  sortable?: boolean
  /** Oculta la columna por debajo de `md` */
  hideOnMobile?: boolean
  class?: string
}

export interface TableSort {
  key: string
  dir: 'asc' | 'desc'
}

export interface Crumb {
  label: string
  to?: RouteLocationRaw
  href?: string
  icon?: IconName
}

export interface Step {
  key: string
  label: string
  description?: string
  icon?: IconName
  /** Marca el paso como fallido (por ejemplo, tema rechazado) */
  failed?: boolean
}

export type StepState = 'done' | 'current' | 'todo' | 'failed'

export type TimelineTone =
  | 'neutral'
  | 'primary'
  | 'accent'
  | 'success'
  | 'warning'
  | 'danger'

export interface TimelineItem {
  id: string | number
  title: string
  description?: string
  /** Fecha ISO del evento */
  date?: string | Date
  /** Responsable del cambio */
  actor?: string
  actorRole?: string
  icon?: IconName
  tone?: TimelineTone
}

export interface DescriptionItem {
  key: string
  label: string
  value?: string | number | null
  icon?: IconName
  /** Ocupa el ancho completo de la cuadrícula */
  full?: boolean
}

/** Entrada del menú lateral de la aplicación. */
export interface NavItem {
  label: string
  icon: IconName
  to?: RouteLocationRaw
  /** Insignia numérica (pendientes, notificaciones) */
  badge?: number | string
  /** Sección a la que pertenece */
  section?: string
  children?: NavItem[]
}

/**
 * Color de una marca en una gráfica. `series` es la serie única; el resto son estados con
 * significado fijo (pendiente, en curso, bien, atención, mal). Ver los tokens `--chart-*`.
 */
export type ChartColor = 'series' | 'pending' | 'progress' | 'good' | 'warning' | 'critical'

/** Un dato de una gráfica de barras o de dona. */
export interface ChartDatum {
  key: string
  label: string
  value: number
  /** Solo en la dona: color por estado. Las barras usan siempre `series`. */
  color?: ChartColor
  icon?: IconName
  /** Texto adicional que se muestra en el tooltip. */
  hint?: string
}

/** Variables CSS de color leídas del tema activo. */
export interface ChartTokens {
  series: string
  pending: string
  progress: string
  good: string
  warning: string
  critical: string
  grid: string
  axis: string
  surface: string
  border: string
  text: string
  muted: string
  subtle: string
  font: string
}

export type ToastTone = 'info' | 'success' | 'warning' | 'danger' | 'neutral'

export interface Toast {
  id: number
  title: string
  description?: string
  tone: ToastTone
  icon?: IconName
  /** Milisegundos antes de cerrarse; 0 lo deja fijo */
  duration: number
  action?: { label: string; onClick: () => void }
}

export type ToastOptions = Partial<Omit<Toast, 'id' | 'title'>>

