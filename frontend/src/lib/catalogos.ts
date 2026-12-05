import { listarLineas, listarPeriodos } from '@/services/catalogos.service'
import type { LineaApi, PeriodoApi } from '@/models/catalogo.model'

export type { LineaApi, PeriodoApi } from '@/models/catalogo.model'

export function cargarLineas(soloActivas = false): Promise<LineaApi[]> {
  return listarLineas(soloActivas ? { activo: true } : {})
}

export function cargarPeriodos(): Promise<PeriodoApi[]> {
  return listarPeriodos()
}
