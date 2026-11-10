import { api } from './api'
import { backendEnabled } from './config'

/** Línea de investigación (`GET /catalogs/lines`). */
export interface LineaApi {
  id: string
  name: string
  active: boolean
  /** Cuántas tesis la usan. */
  theses: number
}

/** Periodo académico (`GET /catalogs/periods`). */
export interface PeriodoApi {
  id: string
  code: string
  startsOn: string
  endsOn: string
  current: boolean
}

export const lineasDemo: LineaApi[] = [
  { id: 'l1', name: 'Ciencia de datos', active: true, theses: 6 },
  { id: 'l2', name: 'Ingeniería de software', active: true, theses: 9 },
  { id: 'l3', name: 'Redes y seguridad', active: true, theses: 4 },
  { id: 'l4', name: 'Sistemas de información', active: false, theses: 2 },
]

export const periodosDemo: PeriodoApi[] = [
  { id: 'p2', code: '2026-II', startsOn: '2026-08-01', endsOn: '2026-12-20', current: true },
  { id: 'p1', code: '2026-I', startsOn: '2026-03-02', endsOn: '2026-07-24', current: false },
]

export async function cargarLineas(soloActivas = false): Promise<LineaApi[]> {
  if (!backendEnabled) return lineasDemo.filter((l) => !soloActivas || l.active)
  const { data } = await api.get<LineaApi[]>('/catalogs/lines', { params: soloActivas ? { active: true } : {} })
  return data
}

export async function cargarPeriodos(): Promise<PeriodoApi[]> {
  if (!backendEnabled) return periodosDemo
  return (await api.get<PeriodoApi[]>('/catalogs/periods')).data
}
