/** Tipos y estados de los documentos de etapa (perfil y proyecto). */

import type { ItemChecklistApi } from './checklist-perfil'

export type TipoDocumento = 'perfil' | 'proyecto'

export type EstadoDocumento =
  | 'en_desarrollo'
  | 'en_designacion'
  | 'en_revision_jurado'
  | 'aprobado_jurado'
  | 'observado_jurado'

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

/** Zona elegida en el visor para una observación nueva (coordenadas normalizadas 0–1 dentro de la página). */
export interface AnclajeNuevo {
  /** Ausente cuando se ancla por cita en un DOCX (no tiene páginas). */
  page?: number
  quote?: string
  x?: number
  y?: number
  width?: number
  height?: number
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

export type EstadoRevisionAvance = 'pendiente' | 'revisado' | 'observado'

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
  reviewStatus: EstadoRevisionAvance
  reviewedAt: string | null
  openObservations: number
  observations: ObservacionDocumentoApi[]
  /** Versión del envío formal que usó este avance; `null` si sigue siendo un borrador. */
  sentVersion?: number | null
  /** El estudiante puede enviar formalmente este avance ahora. */
  sendable?: boolean
}

export type EstadoEnvio = 'en_designacion' | 'en_revision_jurado' | 'observado' | 'aprobado'

/** Un envío formal de la etapa a los tribunales (cada reenvío es una versión nueva). */
export interface EnvioApi {
  id: string
  version: number
  status: EstadoEnvio
  advanceId: string
  sentAt: string
}

export interface DictamenApi {
  id: string
  stage: 'jurado'
  decision: 'aprobado' | 'observado'
  comment: string
  /** Formulario de evaluación del perfil que respalda el voto; `null` en el voto del proyecto. */
  checklist: ItemChecklistApi[] | null
  createdAt: string
  actor: { id: string; name: string; role: string }
}

export interface ResultadoJuradoApi {
  total: number
  votes: number
  approvals: number
  observed: number
  result: 'pendiente' | 'aprobado' | 'observado'
  decisions: DictamenApi[]
  /** Votos de la ronda anterior (la que se devolvió), para precargar la nueva revisión. */
  previousDecisions: DictamenApi[]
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
  submissions: EnvioApi[]
  /** Hay un avance que el estudiante puede enviar ahora a los tribunales. */
  canSend: boolean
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
  en_desarrollo: { label: 'En desarrollo', tono: 'neutral', pista: 'El estudiante trabaja en borradores con su tutor.' },
  en_designacion: { label: 'Esperando tribunal', tono: 'info', pista: 'Coordinación designa a los tribunales y lo envía.' },
  en_revision_jurado: { label: 'En revisión del tribunal', tono: 'info', pista: 'Los tribunales evalúan la versión enviada.' },
  aprobado_jurado: { label: 'Aprobado por el tribunal', tono: 'success', pista: 'La etapa quedó aprobada.' },
  observado_jurado: { label: 'Observado por el tribunal', tono: 'warning', pista: 'El tribunal pidió correcciones: corrige y reenvía.' },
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

/** Metadatos del estado; un estado que el frontend no conoce se muestra tal cual en vez de romper la pantalla. */
export function metaEstadoDocumento(estado: string) {
  return (
    (estadoDocumentoMeta as Record<string, (typeof estadoDocumentoMeta)[EstadoDocumento]>)[estado] ?? {
      label: estado.replace(/_/g, ' '),
      tono: 'neutral' as const,
      pista: '',
    }
  )
}
