import { http, listarTodo } from '@/services/http'
import type { ActualizarTesisRequest, CrearTesisRequest, InformeApi, ListarTesisParams, TesisApiCompleta } from '@/models/tesis.model'
import type { RondaApi } from '@/models/vistas.model'

export function listarTesis(params: ListarTesisParams = {}): Promise<TesisApiCompleta[]> {
  return listarTodo<TesisApiCompleta>('/theses', params)
}

export function obtenerTesis(id: string): Promise<TesisApiCompleta> {
  return http.get<TesisApiCompleta>(`/theses/${id}`).then((r) => r.data)
}

export function crearTesis(datos: CrearTesisRequest): Promise<TesisApiCompleta> {
  return http.post<TesisApiCompleta>('/theses', datos).then((r) => r.data)
}

export function actualizarTesis(id: string, datos: ActualizarTesisRequest): Promise<TesisApiCompleta> {
  return http.patch<TesisApiCompleta>(`/theses/${id}`, datos).then((r) => r.data)
}

/** Rondas de evaluación del jurado de una tesis. */
export function listarEvaluaciones(tesisId: string): Promise<{ rounds: RondaApi[] }> {
  return http
    .get<{ rounds: RondaApi[] }>(`/theses/${tesisId}/evaluations`)
    .then((r) => r.data)
}

/** Tesis del estudiante con sesión. */
export function obtenerMiTesis(): Promise<TesisApiCompleta> {
  return http.get<TesisApiCompleta>('/theses/mine').then((r) => r.data)
}

/** Versiones del informe final, de la más reciente a la más antigua. */
export function listarInformes(tesisId: string): Promise<InformeApi[]> {
  return http.get<InformeApi[]>(`/theses/${tesisId}/report`).then((r) => r.data)
}

export function subirInforme(tesisId: string, archivo: File, comentario: string): Promise<void> {
  const form = new FormData()
  form.append('file', archivo)
  if (comentario) form.append('comment', comentario)
  return http.post(`/theses/${tesisId}/report`, form).then(() => undefined)
}

export async function descargarInforme(tesisId: string, informeId: string): Promise<Blob> {
  const { data } = await http.get<Blob>(`/theses/${tesisId}/report/${informeId}/file`, {
    responseType: 'blob',
  })
  return data
}
