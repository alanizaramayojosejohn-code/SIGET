export interface StudentRowInput {
  nombres: string
  apellidos: string
  carnet: string
  codigo?: string
  titulo?: string
  linea?: string
  modalidad?: string
  asesor?: string
}

export interface ParsedStudents {
  rows: StudentRowInput[]
  /** Problema que impide usar el archivo (faltan columnas, está vacío…). */
  error: string | null
}
