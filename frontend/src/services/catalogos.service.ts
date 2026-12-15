import { http } from '@/services/http'
import type { CarreraApi, LineaApi, PeriodoApi, ListarLineasParams } from '@/models/catalogo.model'

// ── Líneas de investigación ──────────────────────────────────

export function listarLineas(params: ListarLineasParams = {}): Promise<LineaApi[]> {
  return http.get<LineaApi[]>('/catalogs/lines', { params }).then((r) => r.data)
}

export function crearLinea(nombre: string): Promise<LineaApi> {
  return http.post<LineaApi>('/catalogs/lines', { nombre }).then((r) => r.data)
}

export function actualizarLinea(
  id: string,
  datos: { nombre?: string; activo?: boolean },
): Promise<LineaApi> {
  return http.patch<LineaApi>(`/catalogs/lines/${id}`, datos).then((r) => r.data)
}

export function eliminarLinea(id: string): Promise<void> {
  return http.delete(`/catalogs/lines/${id}`).then(() => undefined)
}

// ── Periodos académicos ──────────────────────────────────────

export function listarPeriodos(): Promise<PeriodoApi[]> {
  return http.get<PeriodoApi[]>('/catalogs/periods').then((r) => r.data)
}

export interface DatosPeriodo {
  codigo?: string
  iniciaEn?: string
  terminaEn?: string
  vigente?: boolean
}

export function crearPeriodo(datos: DatosPeriodo & { codigo: string }): Promise<PeriodoApi> {
  return http.post<PeriodoApi>('/catalogs/periods', datos).then((r) => r.data)
}

export function actualizarPeriodo(id: string, datos: DatosPeriodo): Promise<PeriodoApi> {
  return http.patch<PeriodoApi>(`/catalogs/periods/${id}`, datos).then((r) => r.data)
}

// ── Carreras y menciones ─────────────────────────────────────

export function listarCarreras(): Promise<CarreraApi[]> {
  return http.get<CarreraApi[]>('/catalogs/careers').then((r) => r.data)
}
