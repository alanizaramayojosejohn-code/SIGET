/** Tipos y estados de los documentos de etapa (perfil y proyecto). */

export type TipoDocumento = 'perfil' | 'proyecto'

export type EstadoDocumento =
  | 'en_desarrollo'
  | 'en_revision_tutor'
  | 'observado_tutor'
  | 'aprobado_tutor'
  | 'en_revision_jurado'
  | 'aprobado_jurado'
  | 'rechazado_jurado'

export type EstadoObservacion = 'abierta' | 'atendida' | 'resuelta' | 'descartada'

/** Zona del documento a la que se ancla una observación (coordenadas normalizadas 0–1). */
export interface AnclajeObservacion {
  page?: number
  x?: number
  y?: number
  width?: number
  height?: number
  quote?: string
}

export interface ObservacionDocumentoApi {
  id: string
  detail: string
  kind: 'general' | 'anclada'
  page: number | null
  anchor: AnclajeObservacion | null
  blocking: boolean
  status: EstadoObservacion
  reply: string
  repliedAt: string | null
  resolvedAt: string | null
  createdAt: string
  author: { id: string; name: string }
  resolver: { id: string; name: string } | null
}

export interface AvanceApi {
  id: string
  version: number
  originalName: string
  mimeType: string
  sizeBytes: number
  comment: string
  origen: 'programada' | 'libre'
  taskId: string | null
  uploadedAt: string
  openObservations: number
  observations: ObservacionDocumentoApi[]
}

export interface DictamenApi {
  id: string
  stage: 'tutor' | 'jurado'
  decision: 'aprobado' | 'observado' | 'rechazado'
  comment: string
  createdAt: string
  actor: { id: string; name: string; role: string }
}

export interface ResultadoJuradoApi {
  total: number
  votes: number
  approvals: number
  rejections: number
  result: 'pendiente' | 'aprobado' | 'rechazado' | 'desempate'
  decisions: DictamenApi[]
}

export interface DocumentoApi {
  id: string
  tipo: TipoDocumento
  estado: EstadoDocumento
  currentVersion: number
  approvedAdvanceId: string | null
  createdAt: string
  updatedAt: string
  avances: AvanceApi[]
  latestAdvance: AvanceApi | null
  openObservations: number
  tutorDecision: DictamenApi | null
  jury: ResultadoJuradoApi
}

export interface TesisDocumentosApi {
  thesisId: string
  fase: 'tema' | 'perfil' | 'proyecto'
  perfil: DocumentoApi | null
  proyecto: DocumentoApi | null
}

export const documentoEtapaLabel: Record<TipoDocumento, string> = {
  perfil: 'Perfil',
  proyecto: 'Proyecto',
}

export const estadoDocumentoMeta: Record<
  EstadoDocumento,
  { label: string; tono: 'neutral' | 'info' | 'warning' | 'success' | 'danger'; pista: string }
> = {
  en_desarrollo: { label: 'En desarrollo', tono: 'neutral', pista: 'El estudiante prepara una nueva versión.' },
  en_revision_tutor: { label: 'En revisión del tutor', tono: 'info', pista: 'El tutor revisa la versión enviada.' },
  observado_tutor: { label: 'Observado por el tutor', tono: 'warning', pista: 'Hay observaciones que corregir.' },
  aprobado_tutor: { label: 'Aprobado por el tutor', tono: 'info', pista: 'Pendiente de envío al jurado.' },
  en_revision_jurado: { label: 'En revisión del jurado', tono: 'info', pista: 'El jurado evalúa la versión aprobada.' },
  aprobado_jurado: { label: 'Aprobado por el jurado', tono: 'success', pista: 'La etapa quedó aprobada.' },
  rechazado_jurado: { label: 'Rechazado por el jurado', tono: 'danger', pista: 'El jurado devolvió la etapa.' },
}

export const estadoObservacionMeta: Record<
  EstadoObservacion,
  { label: string; tono: 'danger' | 'warning' | 'success' | 'neutral' }
> = {
  abierta: { label: 'Abierta', tono: 'danger' },
  atendida: { label: 'Atendida', tono: 'warning' },
  resuelta: { label: 'Resuelta', tono: 'success' },
  descartada: { label: 'Descartada', tono: 'neutral' },
}
