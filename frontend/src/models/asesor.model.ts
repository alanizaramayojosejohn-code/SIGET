import type { Material, Tarea } from './estudiante.model'
import type { EstadoTesis } from './tesis.model'

export interface Estudiante {
  id: string
  nombre: string
  codigo: string
  tesis: string
  etapa: EstadoTesis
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
