import type { EstadoRevisionAvance } from './documento.model'
import type { TareaEstado } from './estudiante.model'

/** Avance del estudiante que responde a una entrega programada. */
export interface AvanceDeTareaApi {
  id: string
  version: number
  /** Etapa del documento al que pertenece el avance. */
  etapa: 'perfil' | 'proyecto' | null
  nombreOriginal: string
  tipoMime: string
  tamanoBytes: number
  comentario: string
  tardia: boolean
  enviadoEn: string
  estadoRevision: EstadoRevisionAvance
  observacionesAbiertas: number
}

/** Observación hecha sobre un avance de la entrega. */
export interface ObservacionDeTareaApi {
  id: string
  detalle: string
  estado: 'abierta' | 'atendida' | 'resuelta' | 'descartada'
  bloqueante: boolean
  pagina: number | null
  respuesta: string
  creadoEn: string
  avanceId: string
  versionAvance: number
  autor: { id: string; nombre: string }
}

/** Forma de una tarea tal como la devuelve `GET /tasks` y `GET /tasks/:id`. */
export interface TareaApi {
  id: string
  estado: TareaEstado
  venceEn: string
  vencida: boolean
  asignacion: {
    id: string
    titulo: string
    descripcion: string
    creadoEn: string
    materiales: { id: string; nombreOriginal: string; tamanoBytes: number; tipo: 'documento' | 'imagen' }[]
  }
  tutor: { id: string; nombre: string }
  tesis: { id: string; codigo: string }
  estudiante: { id: string; nombre: string; codigoEstudiante: string | null }
  avances: AvanceDeTareaApi[]
  ultimoAvance: AvanceDeTareaApi | null
  observacionesAbiertas: number
  observaciones: ObservacionDeTareaApi[]
}

/** Parámetros de listado de tareas (`GET /tasks`). */
export type ListarTareasParams = {
  pagina?: number
  limite?: number
  estado?: TareaEstado
  tesisId?: string
  creadoPor?: string
}
