import { asesorDe } from '@/models/tesis.mapper'
import type { TesisApiCompleta } from '@/models/tesis.model'
import type { Sustentacion, SustentacionApi, TesisAsignada } from '@/models/jurado.model'

export function aSustentacion(d: SustentacionApi, yoId: string): Sustentacion {
  return {
    id: d.id,
    tesisId: d.thesis.id,
    at: d.startsAt,
    lugar: d.place,
    modo: d.mode,
    colegas: d.jury.filter((j) => j.id !== yoId).map((j) => j.name),
    estado: d.status,
    acta: {
      nota: d.acta.finalScore,
      observacion: d.acta.observations ?? '',
      calificadoPor: d.acta.gradedBy?.name ?? null,
    },
    cerrada: d.acta.closed,
  }
}

export function aTesisAsignada(t: TesisApiCompleta): TesisAsignada {
  return {
    id: t.id,
    codigo: t.codigo,
    titulo: t.titulo,
    estudiante: t.estudiante.nombre,
    asesor: asesorDe(t)?.nombre ?? 'Sin asesor',
    estado: t.estado,
    documentos: t.documentos,
  }
}
