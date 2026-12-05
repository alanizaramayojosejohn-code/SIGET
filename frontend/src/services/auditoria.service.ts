import { http } from '@/services/http'
import type { AuditoriaApi } from '@/lib/historial'

export interface PaginaAuditoria {
  items: AuditoriaApi[]
  total: number
}

export function listarAuditoria(params: Record<string, unknown> = {}): Promise<PaginaAuditoria> {
  return http.get<PaginaAuditoria>('/audit', { params }).then((r) => r.data)
}

/** Historial de una tesis (`GET /theses/:id/history`). */
export function listarHistorialTesis(
  tesisId: string,
  params: Record<string, unknown> = {},
): Promise<AuditoriaApi[]> {
  return http
    .get<{ items: AuditoriaApi[] }>(`/theses/${tesisId}/history`, { params })
    .then((r) => r.data.items)
}
