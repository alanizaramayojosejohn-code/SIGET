import type { RoleMeta, UserRole } from '@/models/usuario.model'
import type { MetaEstado, EstadoTesis } from '@/models/tesis.model'
import type { EventoTipo, TareaEstado } from '@/models/estudiante.model'
import type { Dictamen, EvalEstado } from '@/models/jurado.model'
import type { IconName } from './icons'
import type { BadgeTone } from './types'

export type { RoleMeta, UserRole } from '@/models/usuario.model'
export type { MetaEstado, EstadoTesis } from '@/models/tesis.model'

export const thesisStatusMeta: Record<EstadoTesis, MetaEstado> = {
  propuesta: {
    etiqueta: 'Propuesta',
    tono: 'neutral',
    icono: 'file-text',
    pista: 'Registrada, a la espera de revisión del tema',
  },
  observada: {
    etiqueta: 'Observada',
    tono: 'warning',
    icono: 'alert-triangle',
    pista: 'Con observaciones por levantar',
  },
  tema_aprobado: {
    etiqueta: 'Tema aprobado',
    tono: 'info',
    icono: 'check-circle',
    pista: 'Tema y asesor aprobados por coordinación',
  },
  en_desarrollo: {
    etiqueta: 'En desarrollo',
    tono: 'accent',
    icono: 'workflow',
    pista: 'Ejecución del plan de tesis con seguimiento del asesor',
  },
  en_revision: {
    etiqueta: 'En revisión',
    tono: 'warning',
    icono: 'eye',
    pista: 'Informe final en revisión',
  },
  jurado: {
    etiqueta: 'Con jurado',
    tono: 'violet',
    icono: 'scale',
    pista: 'Jurado designado, en evaluación del informe',
  },
  sustentacion: {
    etiqueta: 'Defensa',
    tono: 'teal',
    icono: 'calendar-check',
    pista: 'Defensa programada',
  },
  aprobada: {
    etiqueta: 'Aprobada',
    tono: 'success',
    icono: 'award',
    pista: 'Defendida y aprobada por el jurado',
  },
  desaprobada: {
    etiqueta: 'Desaprobada',
    tono: 'danger',
    icono: 'x-circle',
    pista: 'Desaprobada por el jurado',
  },
  archivada: {
    etiqueta: 'Archivada',
    tono: 'outline',
    icono: 'archive',
    pista: 'Expediente cerrado y archivado',
  },
}

/** Orden canónico del flujo, para steppers y filtros. */
export const thesisFlow: EstadoTesis[] = [
  'propuesta',
  'tema_aprobado',
  'en_desarrollo',
  'en_revision',
  'jurado',
  'sustentacion',
  'aprobada',
]

export const roleMeta: Record<UserRole, RoleMeta> = {
  universitario: { label: 'Universitario', tone: 'accent', icon: 'graduation-cap' },
  docente: { label: 'Docente', tone: 'primary', icon: 'user-check' },
  jurado: { label: 'Jurado', tone: 'violet', icon: 'scale' },
  administrador: { label: 'Administrador', tone: 'danger', icon: 'shield-check' },
}

/** Estado de una tarea del estudiante. */
export const tareaEstadoMeta: Record<TareaEstado, { label: string; tone: BadgeTone; icon: IconName }> = {
  pendiente: { label: 'Pendiente', tone: 'neutral', icon: 'clock' },
  entregado: { label: 'En revisión', tone: 'info', icon: 'send' },
  observado: { label: 'Con observaciones', tone: 'warning', icon: 'alert-triangle' },
  aprobado: { label: 'Aprobado', tone: 'success', icon: 'check-circle' },
}

/** Tipo de evento del cronograma. */
export const eventoTipoMeta: Record<EventoTipo, { label: string; tone: BadgeTone; icon: IconName }> = {
  entrega: { label: 'Entrega', tone: 'accent', icon: 'upload' },
  reunion: { label: 'Reunión', tone: 'teal', icon: 'users' },
  hito: { label: 'Hito', tone: 'violet', icon: 'flag' },
  sustentacion: { label: 'Defensa', tone: 'primary', icon: 'calendar-check' },
}

/** Dictamen del jurado sobre una evaluación. */
export const dictamenMeta: Record<Dictamen, { label: string; tone: BadgeTone; icon: IconName }> = {
  aprobado: { label: 'Aprobado', tone: 'success', icon: 'check-circle' },
  observado: { label: 'Observado', tone: 'warning', icon: 'alert-triangle' },
  desaprobado: { label: 'Desaprobado', tone: 'danger', icon: 'x-circle' },
}

/** Avance de la evaluación de una tesis por parte del jurado. */
export const evalEstadoMeta: Record<EvalEstado, { label: string; tone: BadgeTone; icon: IconName }> = {
  pendiente: { label: 'Por evaluar', tone: 'neutral', icon: 'clock' },
  en_evaluacion: { label: 'En evaluación', tone: 'info', icon: 'pencil' },
  dictaminada: { label: 'Dictaminada', tone: 'success', icon: 'check-circle' },
}
