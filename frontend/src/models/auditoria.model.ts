import type { UserRole } from './usuario.model'

/** Cambio de un campo tal como lo registra la auditoría. */
export interface CambioApi {
  from: unknown
  to: unknown
}

/** Entrada del historial (`GET /theses/:id/history` y `GET /audit`). */
export interface AuditoriaApi {
  id: string
  at: string
  entity: string
  entityId: string
  thesisId: string | null
  action: 'create' | 'update' | 'delete'
  actor: { id: string; name: string; role: UserRole } | null
  changes: Record<string, CambioApi>
}

/** Parámetros de listado de auditoría (`GET /audit`). */
export type ListarAuditoriaParams = {
  pagina?: number
  limite?: number
  /** Tabla de la entidad, p. ej. theses. */
  entidad?: string
  /** Id de la entidad auditada. */
  idEntidad?: string
  /** Usuario que hizo el cambio. */
  idActor?: string
  /** Tesis relacionada. */
  tesisId?: string
  /** Acción auditada: alta, cambio o baja. */
  accion?: AuditoriaApi['action']
}

/** Parámetros de listado del historial de una tesis (`GET /theses/:id/history`). */
export type ListarHistorialTesisParams = {
  pagina?: number
  limite?: number
  /** Tabla de la entidad, p. ej. theses. */
  entidad?: string
}
