import type { RolUsuario } from './usuario.model'

/** Cambio de un campo tal como lo registra la auditoría. */
export interface CambioApi {
  desde: unknown
  hasta: unknown
}

/** Entrada del historial (`GET /theses/:id/history` y `GET /audit`). */
export interface AuditoriaApi {
  id: string
  en: string
  entidad: string
  entidadId: string
  tesisId: string | null
  accion: 'crear' | 'actualizar' | 'eliminar'
  actor: { id: string; nombre: string; rol: RolUsuario } | null
  cambios: Record<string, CambioApi>
}

/** Parámetros de listado de auditoría (`GET /audit`). */
export type ListarAuditoriaParams = {
  pagina?: number
  limite?: number
  /** Tabla de la entidad, p. ej. tesis. */
  entidad?: string
  /** Id de la entidad auditada. */
  entidadId?: string
  /** Usuario que hizo el cambio. */
  actorId?: string
  /** Tesis relacionada. */
  tesisId?: string
  /** Acción auditada: alta, cambio o baja. */
  accion?: AuditoriaApi['accion']
}

/** Parámetros de listado del historial de una tesis (`GET /theses/:id/history`). */
export type ListarHistorialTesisParams = {
  pagina?: number
  limite?: number
  /** Tabla de la entidad, p. ej. tesis. */
  entidad?: string
}
