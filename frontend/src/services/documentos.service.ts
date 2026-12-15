import { http } from '@/services/http'
import type { ItemChecklistApi } from '@/models/checklist-perfil'
import type {
  AvanceApi,
  DictamenApi,
  ObservacionDocumentoApi,
  ResultadoJuradoApi,
  TesisDocumentosApi,
  TipoDocumento,
} from '@/models/documento.model'

export function obtenerDocumentos(tesisId: string): Promise<TesisDocumentosApi> {
  return http.get<TesisDocumentosApi>(`/tesis/${tesisId}/documentos`).then((r) => r.data)
}

export function listarAvances(tesisId: string, tipo: TipoDocumento): Promise<AvanceApi[]> {
  return http.get<AvanceApi[]>(`/theses/${tesisId}/documentos/${tipo}/avances`).then((r) => r.data)
}

export function subirAvance(
  tesisId: string,
  tipo: TipoDocumento,
  archivo: File,
  comentario = '',
  tareaId?: string,
): Promise<AvanceApi> {
  const form = new FormData()
  form.append('file', archivo)
  if (comentario) form.append('comentario', comentario)
  if (tareaId) form.append('tareaId', tareaId)
  return http
    .post<AvanceApi>(`/theses/${tesisId}/documentos/${tipo}/avances`, form)
    .then((r) => r.data)
}

/** Descarga el archivo de una versión (con el token de la sesión). */
export async function descargarAvance(avanceId: string): Promise<Blob> {
  const { data } = await http.get<Blob>(`/tesis/avances/${avanceId}/archivo`, { responseType: 'blob' })
  return data
}

/** El estudiante envía formalmente uno de sus avances (ya aprobado por su tutor) a los tribunales. */
export function enviarEtapa(tesisId: string, tipo: TipoDocumento, avanceId: string): Promise<TesisDocumentosApi> {
  return http
    .post<TesisDocumentosApi>(`/theses/${tesisId}/documentos/${tipo}/envios`, { avanceId })
    .then((r) => r.data)
}

export function enviarAlJurado(tesisId: string, tipo: TipoDocumento): Promise<TesisDocumentosApi> {
  return http.post<TesisDocumentosApi>(`/theses/${tesisId}/documentos/${tipo}/enviar-al-jurado`).then((r) => r.data)
}

export function dictaminarJurado(
  tesisId: string,
  tipo: TipoDocumento,
  decision: 'aprobado' | 'observado',
  comentario = '',
  checklist?: ItemChecklistApi[],
): Promise<{ resultado: string; documentos: TesisDocumentosApi }> {
  return http
    .post<{ resultado: string; documentos: TesisDocumentosApi }>(
      `/theses/${tesisId}/documentos/${tipo}/dictamen-jurado`,
      { decision, comentario, checklist },
    )
    .then((r) => r.data)
}

export function resultadoJurado(tesisId: string, tipo: TipoDocumento): Promise<ResultadoJuradoApi> {
  return http.get<ResultadoJuradoApi>(`/theses/${tesisId}/documentos/${tipo}/resultado-jurado`).then((r) => r.data)
}

/** El tutor cierra su revisión de un avance (actualiza también la entrega programada). */
export function revisarAvance(
  avanceId: string,
  decision: 'revisado' | 'observado',
  comentario = '',
): Promise<AvanceApi> {
  return http.post<AvanceApi>(`/tesis/avances/${avanceId}/revision`, { decision, comentario }).then((r) => r.data)
}

export function crearObservacion(
  avanceId: string,
  datos: {
    detalle: string
    pagina?: number
    cita?: string
    x?: number
    y?: number
    ancho?: number
    alto?: number
    bloqueante?: boolean
  },
): Promise<ObservacionDocumentoApi> {
  return http
    .post<ObservacionDocumentoApi>(`/tesis/avances/${avanceId}/observaciones`, datos)
    .then((r) => r.data)
}

export function actualizarObservacion(
  observacionId: string,
  accion: 'responder' | 'atender' | 'resolver' | 'descartar',
  comentario = '',
): Promise<ObservacionDocumentoApi> {
  return http
    .patch<ObservacionDocumentoApi>(`/tesis/observaciones-avance/${observacionId}`, { accion, comentario })
    .then((r) => r.data)
}

export type { DictamenApi }
