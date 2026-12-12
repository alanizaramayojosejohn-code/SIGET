import { http } from '@/services/http'
import type {
  AvanceApi,
  DictamenApi,
  ObservacionDocumentoApi,
  ResultadoJuradoApi,
  TesisDocumentosApi,
  TipoDocumento,
} from '@/models/documento.model'

export function obtenerDocumentos(tesisId: string): Promise<TesisDocumentosApi> {
  return http.get<TesisDocumentosApi>(`/theses/${tesisId}/documents`).then((r) => r.data)
}

export function listarAvances(tesisId: string, tipo: TipoDocumento): Promise<AvanceApi[]> {
  return http.get<AvanceApi[]>(`/theses/${tesisId}/documents/${tipo}/advances`).then((r) => r.data)
}

export function subirAvance(
  tesisId: string,
  tipo: TipoDocumento,
  archivo: File,
  comentario = '',
): Promise<AvanceApi> {
  const form = new FormData()
  form.append('file', archivo)
  if (comentario) form.append('comment', comentario)
  return http
    .post<AvanceApi>(`/theses/${tesisId}/documents/${tipo}/advances`, form)
    .then((r) => r.data)
}

/** Descarga el archivo de una versión (con el token de la sesión). */
export async function descargarAvance(avanceId: string): Promise<Blob> {
  const { data } = await http.get<Blob>(`/theses/advances/${avanceId}/file`, { responseType: 'blob' })
  return data
}

export function solicitarRevision(tesisId: string, tipo: TipoDocumento): Promise<TesisDocumentosApi> {
  return http.post<TesisDocumentosApi>(`/theses/${tesisId}/documents/${tipo}/submit`).then((r) => r.data)
}

export function dictaminarTutor(
  tesisId: string,
  tipo: TipoDocumento,
  decision: 'aprobado' | 'observado',
  comment = '',
): Promise<TesisDocumentosApi> {
  return http
    .post<TesisDocumentosApi>(`/theses/${tesisId}/documents/${tipo}/tutor-decision`, { decision, comment })
    .then((r) => r.data)
}

export function enviarAlJurado(tesisId: string, tipo: TipoDocumento): Promise<TesisDocumentosApi> {
  return http.post<TesisDocumentosApi>(`/theses/${tesisId}/documents/${tipo}/send-to-jury`).then((r) => r.data)
}

export function dictaminarJurado(
  tesisId: string,
  tipo: TipoDocumento,
  decision: 'aprobado' | 'rechazado',
  comment = '',
): Promise<{ resultado: string; documentos: TesisDocumentosApi }> {
  return http
    .post<{ resultado: string; documentos: TesisDocumentosApi }>(
      `/theses/${tesisId}/documents/${tipo}/jury-decision`,
      { decision, comment },
    )
    .then((r) => r.data)
}

export function resultadoJurado(tesisId: string, tipo: TipoDocumento): Promise<ResultadoJuradoApi> {
  return http.get<ResultadoJuradoApi>(`/theses/${tesisId}/documents/${tipo}/jury-result`).then((r) => r.data)
}

export function crearObservacion(
  avanceId: string,
  datos: {
    detail: string
    page?: number
    quote?: string
    x?: number
    y?: number
    width?: number
    height?: number
    blocking?: boolean
  },
): Promise<ObservacionDocumentoApi> {
  return http
    .post<ObservacionDocumentoApi>(`/theses/advances/${avanceId}/observations`, datos)
    .then((r) => r.data)
}

export function actualizarObservacion(
  observacionId: string,
  accion: 'responder' | 'atender' | 'resolver' | 'descartar',
  comment = '',
): Promise<ObservacionDocumentoApi> {
  return http
    .patch<ObservacionDocumentoApi>(`/theses/advance-observations/${observacionId}`, { accion, comment })
    .then((r) => r.data)
}

export type { DictamenApi }
