/** Lectura de planillas (CSV o Excel) y generación de archivos CSV para descargar. */

/** Contraseña provisional de las cuentas creadas en lote: carnet + este texto (igual que en el backend). */
export const PASSWORD_SUFFIX = 'sisINF'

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

export const TEMPLATE_HEADERS = ['nombres', 'apellidos', 'carnet', 'codigo', 'titulo', 'linea', 'modalidad', 'asesor']

/** Quita tildes, signos y mayúsculas para reconocer los encabezados escritos a mano. */
const plain = (text: string) =>
  text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()

/** Nombres con los que se acepta cada columna. */
const ALIASES: Record<keyof StudentRowInput, string[]> = {
  nombres: ['nombres', 'nombre', 'primer nombre'],
  apellidos: ['apellidos', 'apellido'],
  carnet: ['carnet', 'ci', 'cedula', 'carnet de identidad'],
  codigo: ['codigo', 'codigo universitario', 'cod universitario'],
  titulo: ['titulo', 'tesis', 'titulo de la tesis', 'tema'],
  linea: ['linea', 'linea de investigacion'],
  modalidad: ['modalidad'],
  asesor: ['asesor', 'correo asesor', 'correo del asesor', 'asesor correo'],
}

/** Separa un CSV en filas y celdas; entiende comillas y los separadores «,» y «;». */
export function parseCsv(text: string): string[][] {
  const source = text.replace(/^﻿/, '')
  const firstLine = source.split(/\r?\n/, 1)[0] ?? ''
  const delimiter = (firstLine.match(/;/g)?.length ?? 0) > (firstLine.match(/,/g)?.length ?? 0) ? ';' : ','

  const rows: string[][] = []
  let row: string[] = []
  let cell = ''
  let quoted = false

  for (let i = 0; i < source.length; i++) {
    const char = source[i]
    if (quoted) {
      if (char === '"' && source[i + 1] === '"') {
        cell += '"'
        i++
      } else if (char === '"') quoted = false
      else cell += char
    } else if (char === '"') quoted = true
    else if (char === delimiter) {
      row.push(cell)
      cell = ''
    } else if (char === '\n' || char === '\r') {
      if (char === '\r' && source[i + 1] === '\n') i++
      row.push(cell)
      rows.push(row)
      row = []
      cell = ''
    } else cell += char
  }
  if (cell || row.length) {
    row.push(cell)
    rows.push(row)
  }
  return rows
}

/** Lee la primera hoja de un .xlsx o un .csv como tabla de textos. */
export async function readTable(file: File): Promise<string[][]> {
  if (file.name.toLowerCase().endsWith('.csv')) return parseCsv(await file.text())
  const { readSheet } = await import('read-excel-file/browser')
  const sheet = await readSheet(file)
  return sheet.map((row) => row.map((cell) => (cell === null || cell === undefined ? '' : String(cell))))
}

export interface ParsedStudents {
  rows: StudentRowInput[]
  /** Problema que impide usar el archivo (faltan columnas, está vacío…). */
  error: string | null
}

/** Convierte la tabla en filas de estudiantes usando los encabezados de la primera fila. */
export function tableToStudents(table: string[][]): ParsedStudents {
  const header = table[0]
  if (!header) return { rows: [], error: 'El archivo está vacío.' }

  const columnOf = new Map<keyof StudentRowInput, number>()
  header.forEach((title, index) => {
    const name = plain(title ?? '')
    for (const [field, aliases] of Object.entries(ALIASES) as [keyof StudentRowInput, string[]][]) {
      if (aliases.includes(name) && !columnOf.has(field)) columnOf.set(field, index)
    }
  })

  const missing = (['nombres', 'apellidos', 'carnet'] as const).filter((f) => !columnOf.has(f))
  if (missing.length) {
    return { rows: [], error: `Faltan columnas obligatorias: ${missing.join(', ')}. Usa la plantilla.` }
  }

  const rows: StudentRowInput[] = []
  for (const cells of table.slice(1)) {
    const value = (field: keyof StudentRowInput) => (cells[columnOf.get(field) ?? -1] ?? '').trim()
    if (!cells.some((c) => (c ?? '').trim())) continue // fila vacía
    rows.push({
      nombres: value('nombres'),
      apellidos: value('apellidos'),
      carnet: value('carnet'),
      codigo: value('codigo'),
      titulo: value('titulo'),
      linea: value('linea'),
      modalidad: value('modalidad'),
      asesor: value('asesor'),
    })
  }
  if (!rows.length) return { rows: [], error: 'El archivo no tiene estudiantes debajo del encabezado.' }
  return { rows, error: null }
}

// ── Descargas ──────────────────────────────────────────────

const quote = (cell: string) => (/[;"\r\n]/.test(cell) ? `"${cell.replace(/"/g, '""')}"` : cell)

/** Baja un CSV (con BOM y «;» para que Excel en español lo abra bien). */
export function downloadCsv(filename: string, rows: string[][]) {
  const text = '﻿' + rows.map((r) => r.map(quote).join(';')).join('\r\n') + '\r\n'
  const url = URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8' }))
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000)
}

export function downloadStudentsTemplate() {
  downloadCsv('plantilla-estudiantes.csv', [
    TEMPLATE_HEADERS,
    ['Diego Andrés', 'Mamani Peralta', '7777777', '2019-45088', 'Modelo predictivo de deserción universitaria', 'Ciencia de datos', 'Tesis', 'carla.meneses@sistemas.edu.bo'],
    ['Ana María', 'Quispe Rojas', '8888888', '', '', '', '', ''],
  ])
}
