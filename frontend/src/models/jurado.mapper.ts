import { asesorDe } from '@/models/tesis.mapper'
import type { TesisApiCompleta } from '@/models/tesis.model'
import type { Sustentacion, SustentacionApi, TesisAsignada } from '@/models/jurado.model'

export function aSustentacion(d: SustentacionApi, yoId: string): Sustentacion {
  return {
    id: d.id,
    tesisId: d.tesis.id,
    at: d.iniciaEn,
    lugar: d.lugar,
    modo: d.modalidad,
    colegas: d.jurado.filter((j) => j.id !== yoId).map((j) => j.nombre),
    estado: d.estado,
    acta: {
      nota: d.acta.notaFinal,
      observacion: d.acta.observaciones ?? '',
      calificadoPor: d.acta.calificadaPor?.nombre ?? null,
    },
    cerrada: d.acta.cerrada,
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
