import type { TareaEstado } from './estudiante.model'

/** Forma de una tarea tal como la devuelve `GET /tasks` y `GET /tasks/:id`. */
export interface TareaApi {
  id: string
  status: TareaEstado
  dueAt: string
  openObservations: number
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
  submissions: { id: string; originalName: string; comment: string; submittedAt: string }[]
  observations?: {
    id: string
    detail: string
    resolved: boolean
    createdAt: string
    author: { id: string; name: string }
  }[]
}

/** Observación tal como la devuelve `GET /observations`. */
export interface ObservacionApi {
  id: string
  detail: string
  resolved: boolean
  createdAt: string
  author: { id: string; name: string }
  task: { id: string; title: string }
}

/** Parámetros de listado de tareas (`GET /tasks`). */
export type ListarTareasParams = {
  pagina?: number
  limite?: number
  estado?: TareaEstado
  tesisId?: string
  creadoPor?: string
}

/** Parámetros de listado de observaciones (`GET /observations`). */
export type ListarObservacionesParams = {
  page?: number
  limit?: number
  resolved?: boolean
  thesisId?: string
  taskId?: string
  createdBy?: string
}
