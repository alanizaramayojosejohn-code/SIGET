import { http } from '@/services/http'
import type { AuditoriaApi } from '@/lib/historial'
import type { ListarAuditoriaParams, ListarHistorialTesisParams } from '@/models/auditoria.model'

export interface PaginaAuditoria {
  elementos: AuditoriaApi[]
  total: number
}

export function listarAuditoria(params: ListarAuditoriaParams = {}): Promise<PaginaAuditoria> {
  return http.get<PaginaAuditoria>('/auditoria', { params }).then((r) => r.data)
}

/** Historial de una tesis (`GET /tesis/:id/historial`). */
export function listarHistorialTesis(
  tesisId: string,
  params: ListarHistorialTesisParams = {},
): Promise<AuditoriaApi[]> {
  return http
    .get<{ elementos: AuditoriaApi[] }>(`/tesis/${tesisId}/historial`, { params })
    .then((r) => r.data.elementos)
}
