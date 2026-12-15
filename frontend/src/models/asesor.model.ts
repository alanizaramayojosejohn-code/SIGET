import type { AvanceApi, EstadoDocumento, TipoDocumento } from './documento.model'
import type { Material, Tarea } from './estudiante.model'
import type { EstadoTesis } from './tesis.model'

export interface Estudiante {
  id: string
  nombre: string
  codigo: string
  tesis: string
  etapa: EstadoTesis
  /** Cuándo se registró el tema. */
  registrado: string
  /** Motivo con el que el asesor observó el tema, si lo hizo. */
  observacionTema?: string
}

/** Entrega que el asesor crea y asigna a uno o varios estudiantes. */
export interface Maestra {
  id: string
  titulo: string
  descripcion: string
  limite: string
  estudianteIds: string[]
  /** Cuándo se creó; las tareas de los estudiantes heredan esta fecha. */
  publicada?: string
  /** Documentos e imágenes de ayuda para el estudiante. */
  materiales?: Material[]
}

/** Tarea concreta de un estudiante (una entrega maestra por estudiante). */
export interface Asignacion {
  estudianteId: string
  tarea: Tarea
}

export interface EventoAsesor {
  id: string
  titulo: string
  detalle: string
  at: string
  tipo: 'entrega' | 'reunion' | 'hito' | 'sustentacion'
}

/** Datos del formulario de una entrega maestra. */
export type DatosMaestra = Omit<Maestra, 'id' | 'publicada'>

/**
 * Algo que el tutor debe revisar, un ítem por estudiante y documento: su avance pendiente más reciente,
 * o el tema que espera su decisión.
 */
export interface PorRevisar {
  estudianteId: string
  estudiante: string
  tipo: 'tema' | TipoDocumento
  /** Último avance pendiente; no existe cuando el ítem es un tema. */
  avance?: AvanceApi
  estadoDocumento?: EstadoDocumento
  /** Título de la entrega programada a la que responde el avance, si la hay. */
  entrega?: string
  /** Cuántos avances anteriores siguen sin revisar. */
  anterioresPendientes: number
  /** Desde cuándo espera: la subida del avance o el registro del tema. */
  fecha: string
}

/** Cómo van los estudiantes de una entrega: quién entregó, quién falta y quién está atrasado. */
export interface EstadoEntrega {
  entregaron: Estudiante[]
  faltan: Estudiante[]
  atrasados: Estudiante[]
}
