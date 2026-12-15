export interface FilaEstudianteEntrada {
  nombres: string
  apellidos: string
  carnet: string
  codigo?: string
  carrera?: string
  mencion?: string
  asesor?: string
}

export interface EstudiantesLeidos {
  rows: FilaEstudianteEntrada[]
  /** Problema que impide usar el archivo (faltan columnas, está vacío…). */
  error: string | null
}
