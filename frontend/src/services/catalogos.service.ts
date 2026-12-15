import { http } from '@/services/http'
import type { CarreraApi, LineaApi, PeriodoApi, ListarLineasParams } from '@/models/catalogo.model'

// ── Líneas de investigación ──────────────────────────────────

export function listarLineas(params: ListarLineasParams = {}): Promise<LineaApi[]> {
  return http.get<LineaApi[]>('/catalogos/lineas', { params }).then((r) => r.data)
}

export function crearLinea(nombre: string): Promise<LineaApi> {
  return http.post<LineaApi>('/catalogos/lineas', { nombre }).then((r) => r.data)
}

export function actualizarLinea(
  id: string,
  datos: { nombre?: string; activo?: boolean },
): Promise<LineaApi> {
  return http.patch<LineaApi>(`/catalogos/lineas/${id}`, datos).then((r) => r.data)
}

export function eliminarLinea(id: string): Promise<void> {
  return http.delete(`/catalogos/lineas/${id}`).then(() => undefined)
}

// ── Periodos académicos ──────────────────────────────────────

export function listarPeriodos(): Promise<PeriodoApi[]> {
  return http.get<PeriodoApi[]>('/catalogos/periodos').then((r) => r.data)
}

export interface DatosPeriodo {
  codigo?: string
  iniciaEn?: string
  terminaEn?: string
  vigente?: boolean
}

export function crearPeriodo(datos: DatosPeriodo & { codigo: string }): Promise<PeriodoApi> {
  return http.post<PeriodoApi>('/catalogos/periodos', datos).then((r) => r.data)
}

export function actualizarPeriodo(id: string, datos: DatosPeriodo): Promise<PeriodoApi> {
  return http.patch<PeriodoApi>(`/catalogos/periodos/${id}`, datos).then((r) => r.data)
}

// ── Carreras y menciones ─────────────────────────────────────

export function listarCarreras(): Promise<CarreraApi[]> {
  return http.get<CarreraApi[]>('/catalogos/carreras').then((r) => r.data)
}
