import { http } from '@/services/http'
import type { Criterio, Dictamen, EvaluacionApi, MiTesisApi } from '@/models/jurado.model'

/** Rúbrica del jurado con los criterios y pesos de la nota final. */
export interface RubricaApi {
  criteria: Criterio[]
  maxScore: number
  passingScore: number
}

/** Criterios de evaluación vigentes (`GET /rubric`). */
export function listarRubrica(): Promise<RubricaApi> {
  return http.get<RubricaApi>('/rubric').then((r) => r.data)
}

/** Tesis que el jurado con sesión debe evaluar. */
export function listarMisEvaluaciones(): Promise<MiTesisApi[]> {
  return http.get<MiTesisApi[]>('/evaluations/mine').then((r) => r.data)
}

/** Evaluación del jurado con sesión para una tesis. */
export function obtenerEvaluacion(tesisId: string): Promise<EvaluacionApi> {
  return http.get<EvaluacionApi>(`/theses/${tesisId}/evaluation`).then((r) => r.data)
}

/** Guarda las notas por criterio (la API redondea a pasos de 0,5). */
export function guardarNotas(tesisId: string, notas: Record<string, number>): Promise<void> {
  return http.put(`/theses/${tesisId}/evaluation/scores`, { scores: notas }).then(() => undefined)
}

export function agregarObservacion(tesisId: string, detalle: string): Promise<EvaluacionApi> {
  return http
    .post<EvaluacionApi>(`/theses/${tesisId}/evaluation/observations`, { detail: detalle })
    .then((r) => r.data)
}

export function quitarObservacion(tesisId: string, observacionId: string): Promise<EvaluacionApi> {
  return http
    .delete<EvaluacionApi>(`/theses/${tesisId}/evaluation/observations/${observacionId}`)
    .then((r) => r.data)
}

export function emitirDictamen(tesisId: string, dictamen: Dictamen): Promise<EvaluacionApi> {
  return http
    .post<EvaluacionApi>(`/theses/${tesisId}/evaluation/verdict`, { verdict: dictamen })
    .then((r) => r.data)
}
