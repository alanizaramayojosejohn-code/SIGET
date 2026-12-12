import { http } from '@/services/http'
import type { AuditoriaApi } from '@/lib/historial'
import type { ListarAuditoriaParams, ListarHistorialTesisParams } from '@/models/auditoria.model'

export interface PaginaAuditoria {
  items: AuditoriaApi[]
  total: number
}

export function listarAuditoria(params: ListarAuditoriaParams = {}): Promise<PaginaAuditoria> {
  return http.get<PaginaAuditoria>('/audit', { params }).then((r) => r.data)
}

/** Historial de una tesis (`GET /theses/:id/history`). */
export function listarHistorialTesis(
  tesisId: string,
  params: ListarHistorialTesisParams = {},
): Promise<AuditoriaApi[]> {
  return http
    .get<{ items: AuditoriaApi[] }>(`/theses/${tesisId}/history`, { params })
    .then((r) => r.data.items)
}
