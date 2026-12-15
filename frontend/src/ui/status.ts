import type { MetaRol, RolUsuario } from '@/models/usuario.model'
import type { MetaEstado, EstadoTesis } from '@/models/tesis.model'
import type { EventoTipo, TareaEstado } from '@/models/estudiante.model'
import type { IconName } from './icons'
import type { BadgeTone } from './types'

export type { MetaRol, RolUsuario } from '@/models/usuario.model'
export type { MetaEstado, EstadoTesis } from '@/models/tesis.model'

export const metaEstadoTesis: Record<EstadoTesis, MetaEstado> = {
  propuesta: {
    etiqueta: 'Propuesta',
    tono: 'neutral',
    icono: 'file-text',
    pista: 'Tema registrado, a la espera de la decisión del asesor',
  },
  observada: {
    etiqueta: 'Observada',
    tono: 'warning',
    icono: 'alert-triangle',
    pista: 'Tema con observaciones del asesor por corregir',
  },
  tema_aprobado: {
    etiqueta: 'Tema aprobado',
    tono: 'info',
    icono: 'check-circle',
    pista: 'Tema aprobado: ya se puede entregar el perfil',
  },
  en_desarrollo: {
    etiqueta: 'En desarrollo',
    tono: 'accent',
    icono: 'workflow',
    pista: 'Avances y correcciones con seguimiento del asesor',
  },
  en_revision: {
    etiqueta: 'En revisión',
    tono: 'warning',
    icono: 'eye',
    pista: 'Documento en revisión del asesor o de coordinación',
  },
  jurado: {
    etiqueta: 'Con tribunal',
    tono: 'violet',
    icono: 'scale',
    pista: 'Tribunales designados, revisando el documento',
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
    pista: 'Defendida y aprobada por los tribunales',
  },
  desaprobada: {
    etiqueta: 'Desaprobada',
    tono: 'danger',
    icono: 'x-circle',
    pista: 'Desaprobada en la defensa',
  },
  archivada: {
    etiqueta: 'Archivada',
    tono: 'outline',
    icono: 'archive',
    pista: 'Expediente cerrado y archivado',
  },
}

/** Orden canónico del flujo, para steppers y filtros. */
export const flujoTesis: EstadoTesis[] = [
  'propuesta',
  'tema_aprobado',
  'en_desarrollo',
  'en_revision',
  'jurado',
  'sustentacion',
  'aprobada',
]

export const metaRol: Record<RolUsuario, MetaRol> = {
  universitario: { label: 'Universitario', tone: 'accent', icon: 'graduation-cap' },
  docente: { label: 'Docente', tone: 'primary', icon: 'user-check' },
  jurado: { label: 'Tribunal', tone: 'violet', icon: 'scale' },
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

