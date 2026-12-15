export type TareaEstado = 'pendiente' | 'entregado' | 'observado' | 'aprobado'

export type EventoTipo = 'entrega' | 'reunion' | 'hito' | 'sustentacion'

export interface Tutor {
  id: string
  nombre: string
  cargo: string
  area: string
  email: string
}

export interface Observacion {
  id: string
  tareaId: string
  tutorId: string
  autorNombre?: string
  detalle: string
  at: string
  /** Ya no espera acción del estudiante: la atendió o el tutor la cerró. */
  resuelta: boolean
  estado?: 'abierta' | 'atendida' | 'resuelta' | 'descartada'
  /** Versión del avance sobre la que se hizo. */
  avanceId?: string
  pagina?: number | null
}

/** Un avance del estudiante que responde a una entrega programada. */
export interface Entrega {
  id: string
  archivo: string
  comentario: string
  at: string
  version?: number
  tardia?: boolean
  revision?: 'pendiente' | 'revisado' | 'observado'
}

/** Archivo de ayuda que el creador de la tarea adjunta (guía, plantilla, imagen de ejemplo). */
export interface Material {
  id: string
  nombre: string
  tipo: 'documento' | 'imagen'
  /** Tamaño en bytes. */
  tamano: number
  /** Enlace de descarga o vista previa del archivo. */
  url?: string
}

export interface Tarea {
  id: string
  tutorId: string
  /** Entrega maestra del asesor de la que nace esta tarea. */
  maestraId?: string
  titulo: string
  descripcion: string
  /** Cuándo la publicó el tutor; ordena la lista (las más recientes arriba). */
  publicada?: string
  /** Fecha límite fijada por el tutor. */
  limite: string
  /** Documentos e imágenes de ayuda que subió el creador. */
  materiales?: Material[]
  estado: TareaEstado
  entregas: Entrega[]
}

export interface Evento {
  id: string
  titulo: string
  detalle: string
  at: string
  tipo: EventoTipo
  lugar?: string
}
