import type { Entrega, Material, Observacion, Tarea } from '@/models/estudiante.model'
import type { ObservacionDeTareaApi, TareaApi } from '@/models/tarea.model'

export function aObservacion(o: ObservacionDeTareaApi, tareaId: string): Observacion {
  return {
    id: o.id,
    tareaId,
    tutorId: o.author.id,
    autorNombre: o.author.name,
    detalle: o.detail,
    at: o.createdAt,
    resuelta: o.status !== 'abierta',
    estado: o.status,
    avanceId: o.advanceId,
    pagina: o.page,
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
    entregas: t.advances.map<Entrega>((a) => ({
      id: a.id,
      archivo: a.originalName,
      comentario: a.comment,
      at: a.submittedAt,
      version: a.version,
      tardia: a.late,
      revision: a.reviewStatus,
    })),
  }
}

export function aObservaciones(t: TareaApi): Observacion[] {
  return (t.observations ?? []).map((o) => aObservacion(o, t.id))
}
