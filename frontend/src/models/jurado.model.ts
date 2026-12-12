export type Dictamen = 'aprobado' | 'observado' | 'desaprobado'

export type EvalEstado = 'pendiente' | 'en_evaluacion' | 'dictaminada'

export interface Criterio {
  id: string
  nombre: string
  /** Peso porcentual en la nota final (suman 100). */
  peso: number
}

/** Criterios de evaluación vigentes (suman 100 %). */
export const criterios: Criterio[] = [
  { id: 'c1', nombre: 'Planteamiento del problema', peso: 20 },
  { id: 'c2', nombre: 'Marco teórico', peso: 20 },
  { id: 'c3', nombre: 'Metodología', peso: 25 },
  { id: 'c4', nombre: 'Resultados y discusión', peso: 25 },
  { id: 'c5', nombre: 'Redacción y formato', peso: 10 },
]

export interface TesisAsignada {
  id: string
  codigo: string
  titulo: string
  estudiante: string
  asesor: string
  informe: { archivo: string; version: number; at: string }
  /** Id del informe en la API (para descargarlo); null si aún no hay informe. */
  informeId?: string | null
}

export interface ObservacionJurado {
  id: string
  detalle: string
  at: string
}

export interface Evaluacion {
  /** Nota 0–20 por criterio; null si aún no se califica. */
  notas: Record<string, number | null>
  observaciones: ObservacionJurado[]
  dictamen: Dictamen | null
  /** false cuando ya no se puede modificar (sin informe, fuera de la etapa de jurado o ya dictaminada). */
  editable?: boolean
}

/** Mi evaluación tal como la devuelve `GET /theses/:id/evaluation` y las acciones sobre ella. */
export interface EvaluacionApi {
  report: { id: string; version: number; originalName: string } | null
  editable: boolean
  scores: Record<string, number>
  verdict: Dictamen | null
  observations: { id: string; detail: string; createdAt: string }[]
}

/** Elemento de `GET /evaluations/mine`. */
export interface MiTesisApi {
  thesis: { id: string; code: string; title: string; student: { name: string } }
  report: { id: string; version: number; originalName: string } | null
}

/** Defensa tal como la devuelve `GET /defenses`. */
export interface SustentacionApi {
  id: string
  startsAt: string
  mode: 'presencial' | 'virtual'
  place: string
  status: 'programada' | 'realizada'
  thesis: { id: string }
  jury: { id: string; name: string; role: string }[]
  acta: {
    closed: boolean
    myScore?: number | null
    myObservations?: string
    scores?: { jurorId: string; name: string; score: number | null; observations?: string }[]
  }
}

export interface Sustentacion {
  id: string
  tesisId: string
  at: string
  lugar: string
  modo: 'presencial' | 'virtual'
  /** Otros miembros del jurado (yo siempre participo). */
  colegas: string[]
  estado: 'programada' | 'realizada'
  /** Nota que cada miembro puso en el acta; `yo` es la mía. */
  acta: { yo: number | null; otros: Record<string, number>; observacion: string }
  cerrada: boolean
  /** Soy el presidente del jurado: puedo dar la defensa por realizada. */
  presidente?: boolean
}
