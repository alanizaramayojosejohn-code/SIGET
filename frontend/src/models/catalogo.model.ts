/** Línea de investigación (`GET /catalogs/lines`). */
export interface LineaApi {
  id: string
  nombre: string
  activo: boolean
  /** Cuántas tesis la usan. */
  tesis: number
}

/** Periodo académico (`GET /catalogs/periods`). */
export interface PeriodoApi {
  id: string
  codigo: string
  iniciaEn: string
  terminaEn: string
  vigente: boolean
}

/** Parámetros de listado de líneas (`GET /catalogs/lines`). */
export type ListarLineasParams = {
  activo?: boolean
}

/** Carrera con sus menciones (`GET /catalogs/careers`). */
export interface CarreraApi {
  id: string
  nombre: string
  menciones: { id: string; nombre: string }[]
}
