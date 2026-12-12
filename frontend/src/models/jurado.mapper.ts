import { asesorDe } from '@/models/tesis.mapper'
import type { TesisApiCompleta } from '@/models/tesis.model'
import {
  criterios,
  type Evaluacion,
  type EvaluacionApi,
  type MiTesisApi,
  type Sustentacion,
  type SustentacionApi,
  type TesisAsignada,
} from '@/models/jurado.model'

export function aEvaluacion(e: EvaluacionApi): Evaluacion {
  return {
    notas: Object.fromEntries(criterios.map((c) => [c.id, e.scores[c.id] ?? null])),
    observaciones: e.observations.map((o) => ({ id: o.id, detalle: o.detail, at: o.createdAt })),
    dictamen: e.verdict,
    editable: e.editable,
  }
}

export function aSustentacion(d: SustentacionApi, yoId: string): Sustentacion {
  const otros = (d.acta.scores ?? []).filter((x) => x.jurorId !== yoId && x.score !== null)
  return {
    id: d.id,
    tesisId: d.thesis.id,
    at: d.startsAt,
    lugar: d.place,
    modo: d.mode,
    colegas: d.jury.filter((j) => j.id !== yoId).map((j) => j.name),
    estado: d.status,
    acta: {
      yo: d.acta.myScore ?? null,
      otros: Object.fromEntries(otros.map((x) => [x.name, x.score as number])),
      observacion: d.acta.myObservations ?? '',
    },
    cerrada: d.acta.closed,
    presidente: d.jury.some((j) => j.id === yoId && j.role === 'presidente'),
  }
}

export function aTesisAsignada(m: MiTesisApi, t: TesisApiCompleta | undefined): TesisAsignada {
  return {
    id: m.thesis.id,
    codigo: m.thesis.code,
    titulo: m.thesis.title,
    estudiante: m.thesis.student.name,
    asesor: (t && asesorDe(t)?.nombre) ?? 'Sin asesor',
    informe: {
      archivo: m.report?.originalName ?? 'Sin informe',
      version: m.report?.version ?? 0,
      at: t?.informe?.enviadoEn ?? t?.actualizadoEn ?? new Date().toISOString(),
    },
    informeId: m.report?.id ?? null,
  }
}
