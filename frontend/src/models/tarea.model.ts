import type { EstadoRevisionAvance } from './documento.model'
import type { TareaEstado } from './estudiante.model'

/** Avance del estudiante que responde a una entrega programada. */
export interface AvanceDeTareaApi {
  id: string
  version: number
  /** Etapa del documento al que pertenece el avance. */
  stage: 'perfil' | 'proyecto' | null
  originalName: string
  mimeType: string
  sizeBytes: number
  comment: string
  late: boolean
  submittedAt: string
  reviewStatus: EstadoRevisionAvance
  openObservations: number
}

/** Observación hecha sobre un avance de la entrega. */
export interface ObservacionDeTareaApi {
  id: string
  detail: string
  status: 'abierta' | 'atendida' | 'resuelta' | 'descartada'
  blocking: boolean
  page: number | null
  reply: string
  createdAt: string
  advanceId: string
  advanceVersion: number
  author: { id: string; name: string }
}

/** Forma de una tarea tal como la devuelve `GET /tasks` y `GET /tasks/:id`. */
export interface TareaApi {
  id: string
  status: TareaEstado
  dueAt: string
  overdue: boolean
  assignment: {
    id: string
    title: string
    description: string
    createdAt: string
    materials: { id: string; originalName: string; sizeBytes: number; kind: 'documento' | 'imagen' }[]
  }
  tutor: { id: string; name: string }
  thesis: { id: string; code: string }
  student: { id: string; name: string; studentCode: string | null }
  advances: AvanceDeTareaApi[]
  latestAdvance: AvanceDeTareaApi | null
  openObservations: number
  observations: ObservacionDeTareaApi[]
}

/** Parámetros de listado de tareas (`GET /tasks`). */
export type ListarTareasParams = {
  pagina?: number
  limite?: number
  estado?: TareaEstado
  tesisId?: string
  creadoPor?: string
}
