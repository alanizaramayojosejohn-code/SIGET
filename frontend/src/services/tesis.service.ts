import { http, listarTodo } from '@/services/http'
import type {
  ActualizarTesisRequest,
  CrearTesisRequest,
  ListarTesisParams,
  TemaRequest,
  TesisApiCompleta,
} from '@/models/tesis.model'

export function listarTesis(params: ListarTesisParams = {}): Promise<TesisApiCompleta[]> {
  return listarTodo<TesisApiCompleta>('/tesis', params)
}

export function obtenerTesis(id: string): Promise<TesisApiCompleta> {
  return http.get<TesisApiCompleta>(`/tesis/${id}`).then((r) => r.data)
}

export function crearTesis(datos: CrearTesisRequest): Promise<TesisApiCompleta> {
  return http.post<TesisApiCompleta>('/tesis', datos).then((r) => r.data)
}

export function actualizarTesis(id: string, datos: ActualizarTesisRequest): Promise<TesisApiCompleta> {
  return http.patch<TesisApiCompleta>(`/tesis/${id}`, datos).then((r) => r.data)
}

/** Tesis del estudiante con sesión. */
export function obtenerMiTesis(): Promise<TesisApiCompleta> {
  return http.get<TesisApiCompleta>('/tesis/mia').then((r) => r.data)
}

/** El estudiante registra su tema: con eso nace su proyecto de grado. */
export function registrarTema(datos: TemaRequest): Promise<TesisApiCompleta> {
  return http.post<TesisApiCompleta>('/tesis/mia', datos).then((r) => r.data)
}

/** El estudiante corrige su tema mientras no esté aprobado. */
export function actualizarMiTema(datos: Partial<TemaRequest>): Promise<TesisApiCompleta> {
  return http.patch<TesisApiCompleta>('/tesis/mia', datos).then((r) => r.data)
}

/** El asesor aprueba u observa el tema propuesto. */
export function dictaminarTema(
  tesisId: string,
  decision: 'aprobado' | 'observado',
  comentario = '',
): Promise<TesisApiCompleta> {
  return http
    .post<TesisApiCompleta>(`/tesis/${tesisId}/dictamen-tema`, { decision, comentario })
    .then((r) => r.data)
}
