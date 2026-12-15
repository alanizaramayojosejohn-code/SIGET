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
  pagina?: number
  x?: number
  y?: number
  ancho?: number
  alto?: number
  cita?: string
}

/** Zona elegida en el visor para una observación nueva (coordenadas normalizadas 0–1 dentro de la página). */
export interface AnclajeNuevo {
  /** Ausente cuando se ancla por cita en un DOCX (no tiene páginas). */
  pagina?: number
  cita?: string
  x?: number
  y?: number
  ancho?: number
  alto?: number
}

export interface ObservacionDocumentoApi {
  id: string
  detalle: string
  tipo: 'general' | 'anclada'
  pagina: number | null
  anclaje: AnclajeObservacion | null
  bloqueante: boolean
  estado: EstadoObservacion
  respuesta: string
  respondidaEn: string | null
  resueltaEn: string | null
  creadoEn: string
  autor: { id: string; nombre: string }
  resolutor: { id: string; nombre: string } | null
}

export type EstadoRevisionAvance = 'pendiente' | 'revisado' | 'observado'

export interface AvanceApi {
  id: string
  version: number
  nombreOriginal: string
  tipoMime: string
  tamanoBytes: number
  comentario: string
  origen: 'programada' | 'libre'
  tareaId: string | null
  subidoEn: string
  estadoRevision: EstadoRevisionAvance
  revisadoEn: string | null
  observacionesAbiertas: number
  observaciones: ObservacionDocumentoApi[]
  /** Versión del envío formal que usó este avance; `null` si sigue siendo un borrador. */
  versionEnviada?: number | null
  /** El estudiante puede enviar formalmente este avance ahora. */
  enviable?: boolean
}

export type EstadoEnvio = 'en_designacion' | 'en_revision_jurado' | 'observado' | 'aprobado'

/** Un envío formal de la etapa a los tribunales (cada reenvío es una versión nueva). */
export interface EnvioApi {
  id: string
  version: number
  estado: EstadoEnvio
  avanceId: string
  enviadoEn: string
}

export interface DictamenApi {
  id: string
  etapa: 'jurado'
  decision: 'aprobado' | 'observado'
  comentario: string
  /** Formulario de evaluación del perfil que respalda el voto; `null` en el voto del proyecto. */
  checklist: ItemChecklistApi[] | null
  creadoEn: string
  actor: { id: string; nombre: string; rol: string }
}

export interface ResultadoJuradoApi {
  total: number
  votos: number
  aprobaciones: number
  observados: number
  resultado: 'pendiente' | 'aprobado' | 'observado'
  dictamenes: DictamenApi[]
  /** Votos de la ronda anterior (la que se devolvió), para precargar la nueva revisión. */
  dictamenesPrevios: DictamenApi[]
}

export interface DocumentoApi {
  id: string
  tipo: TipoDocumento
  estado: EstadoDocumento
  versionActual: number
  avanceAprobadoId: string | null
  creadoEn: string
  actualizadoEn: string
  avances: AvanceApi[]
  ultimoAvance: AvanceApi | null
  observacionesAbiertas: number
  envios: EnvioApi[]
  /** Hay un avance que el estudiante puede enviar ahora a los tribunales. */
  puedeEnviar: boolean
  jurado: ResultadoJuradoApi
}

export interface TesisDocumentosApi {
  tesisId: string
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
