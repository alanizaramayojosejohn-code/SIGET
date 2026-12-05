import type { Entrega, Material, Observacion, Tarea } from '@/models/estudiante.model'
import type { ObservacionApi, TareaApi } from '@/models/tarea.model'

export type { ObservacionApi, TareaApi } from '@/models/tarea.model'
export type { TesisApi } from '@/models/tesis.model'

export function aObservacion(o: ObservacionApi): Observacion {
  return {
    id: o.id,
    tareaId: o.task.id,
    tutorId: o.author.id,
    autorNombre: o.author.name,
    detalle: o.detail,
    at: o.createdAt,
    resuelta: o.resolved,
  }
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
    autorNombre: o.author.name,
    detalle: o.detail,
    at: o.createdAt,
    resuelta: o.resolved,
  }))
}
