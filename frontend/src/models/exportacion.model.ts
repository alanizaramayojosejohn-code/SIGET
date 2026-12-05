/** Columna de una exportación: título y cómo obtener el valor de cada fila. */
export interface ColumnaExport<T> {
  titulo: string
  valor: (fila: T) => string | number | null | undefined
  /** Ancho aproximado en caracteres (solo XLSX). */
  ancho?: number
}

export interface DocumentoImprimible {
  titulo: string
  subtitulo?: string
  /** Bloques previos a la tabla: pares etiqueta/valor (p. ej. datos de un acta). */
  datos?: [string, string][]
  /** Tabla principal. */
  columnas?: string[]
  filas?: (string | number | null)[][]
  /** Texto al pie (firmas, observaciones). */
  pie?: string
  /** Líneas de firma al final del documento. */
  firmas?: string[]
}
