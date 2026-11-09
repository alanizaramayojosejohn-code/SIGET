import type { Entrega, Material, Observacion, Tarea, TareaEstado } from '@/stores/estudiante'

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

export function aObservacion(o: ObservacionApi): Observacion {
  return {
    id: o.id,
    tareaId: o.task.id,
    tutorId: o.author.id,
    detalle: o.detail,
    at: o.createdAt,
    resuelta: o.resolved,
  }
}

/** Tesis tal como la devuelve `GET /theses` (solo lo que usa el panel del asesor). */
export interface TesisApi {
  id: string
  title: string
  status: string
  student: { id: string; name: string; studentCode: string | null }
  tutors: { id: string }[]
}

export function aTarea(t: TareaApi): Tarea {
  return {
    id: t.id,
    tutorId: t.tutor.id,
    maestraId: t.assignment.id,
    titulo: t.assignment.title,
    descripcion: t.assignment.description,
    publicada: t.assignment.createdAt,
    limite: t.dueAt,
    estado: t.status,
    materiales: t.assignment.materials.map<Material>((m) => ({
      id: m.id,
      nombre: m.originalName,
      tipo: m.kind,
      tamano: m.sizeBytes,
    })),
    entregas: t.submissions.map<Entrega>((s) => ({
      id: s.id,
      archivo: s.originalName,
      comentario: s.comment,
      at: s.submittedAt,
    })),
  }
}

export function aObservaciones(t: TareaApi): Observacion[] {
  return (t.observations ?? []).map((o) => ({
    id: o.id,
    tareaId: t.id,
    tutorId: o.author.id,
    detalle: o.detail,
    at: o.createdAt,
    resuelta: o.resolved,
  }))
}
