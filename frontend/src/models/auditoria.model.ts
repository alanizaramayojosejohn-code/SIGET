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
