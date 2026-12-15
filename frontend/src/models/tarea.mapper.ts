import type { Entrega, Material, Observacion, Tarea } from '@/models/estudiante.model'
import type { ObservacionDeTareaApi, TareaApi } from '@/models/tarea.model'

export function aObservacion(o: ObservacionDeTareaApi, tareaId: string): Observacion {
  return {
    id: o.id,
    tareaId,
    tutorId: o.autor.id,
    autorNombre: o.autor.nombre,
    detalle: o.detalle,
    at: o.creadoEn,
    resuelta: o.estado !== 'abierta',
    estado: o.estado,
    avanceId: o.avanceId,
    pagina: o.pagina,
  }
}

export function aTarea(t: TareaApi): Tarea {
  return {
    id: t.id,
    tutorId: t.tutor.id,
    maestraId: t.asignacion.id,
    titulo: t.asignacion.titulo,
    descripcion: t.asignacion.descripcion,
    publicada: t.asignacion.creadoEn,
    limite: t.venceEn,
    estado: t.estado,
    materiales: t.asignacion.materiales.map<Material>((m) => ({
      id: m.id,
      nombre: m.nombreOriginal,
      tipo: m.tipo,
      tamano: m.tamanoBytes,
    })),
    entregas: t.avances.map<Entrega>((a) => ({
      id: a.id,
      archivo: a.nombreOriginal,
      comentario: a.comentario,
      at: a.enviadoEn,
      version: a.version,
      tardia: a.tardia,
      revision: a.estadoRevision,
    })),
  }
}

export function aObservaciones(t: TareaApi): Observacion[] {
  return (t.observaciones ?? []).map((o) => aObservacion(o, t.id))
}
