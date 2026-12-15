/** Lectura de planillas (CSV o Excel) y generación de archivos CSV para descargar. */

import type { EstudiantesLeidos, FilaEstudianteEntrada } from '@/models/planilla.model'

export type { EstudiantesLeidos, FilaEstudianteEntrada } from '@/models/planilla.model'

/** Contraseña provisional de las cuentas creadas en lote: carnet + este texto (igual que en el backend). */
export const PASSWORD_SUFFIX = 'sisINF'

export const TEMPLATE_HEADERS = ['nombres', 'apellidos', 'carnet', 'codigo', 'carrera', 'mencion', 'asesor']

/** Quita tildes, signos y mayúsculas para reconocer los encabezados escritos a mano. */
const plain = (text: string) =>
  text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()

/** Nombres con los que se acepta cada columna. */
const ALIASES: Record<keyof FilaEstudianteEntrada, string[]> = {
  nombres: ['nombres', 'nombre', 'primer nombre'],
  apellidos: ['apellidos', 'apellido'],
  carnet: ['carnet', 'ci', 'cedula', 'carnet de identidad'],
  codigo: ['codigo', 'codigo universitario', 'cod universitario'],
  carrera: ['carrera', 'programa'],
  mencion: ['mencion', 'especialidad'],
  asesor: ['asesor', 'correo asesor', 'correo del asesor', 'asesor correo'],
}

/** Separa un CSV en filas y celdas; entiende comillas y los separadores «,» y «;». */
export function parseCsv(text: string): string[][] {
  const source = text.replace(/^﻿/, '')
  const primeraLinea = source.split(/\r?\n/, 1)[0] ?? ''
  const delimiter = (primeraLinea.match(/;/g)?.length ?? 0) > (primeraLinea.match(/,/g)?.length ?? 0) ? ';' : ','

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
export async function leerTabla(file: File): Promise<string[][]> {
  if (file.name.toLowerCase().endsWith('.csv')) return parseCsv(await file.text())
  const { readSheet } = await import('read-excel-file/browser')
  const sheet = await readSheet(file)
  return sheet.map((row) => row.map((cell) => (cell === null || cell === undefined ? '' : String(cell))))
}

/** Convierte la tabla en filas de estudiantes usando los encabezados de la primera fila. */
export function tablaAEstudiantes(table: string[][]): EstudiantesLeidos {
  const header = table[0]
  if (!header) return { rows: [], error: 'El archivo está vacío.' }

  const columnaDe = new Map<keyof FilaEstudianteEntrada, number>()
  header.forEach((title, index) => {
    const name = plain(title ?? '')
    for (const [field, aliases] of Object.entries(ALIASES) as [keyof FilaEstudianteEntrada, string[]][]) {
      if (aliases.includes(name) && !columnaDe.has(field)) columnaDe.set(field, index)
    }
  })

  const missing = (['nombres', 'apellidos', 'carnet'] as const).filter((f) => !columnaDe.has(f))
  if (missing.length) {
    return { rows: [], error: `Faltan columnas obligatorias: ${missing.join(', ')}. Usa la plantilla.` }
  }

  const rows: FilaEstudianteEntrada[] = []
  for (const cells of table.slice(1)) {
    const value = (field: keyof FilaEstudianteEntrada) => (cells[columnaDe.get(field) ?? -1] ?? '').trim()
    if (!cells.some((c) => (c ?? '').trim())) continue // fila vacía
    rows.push({
      nombres: value('nombres'),
      apellidos: value('apellidos'),
      carnet: value('carnet'),
      codigo: value('codigo'),
      carrera: value('carrera'),
      mencion: value('mencion'),
      asesor: value('asesor'),
    })
  }
  if (!rows.length) return { rows: [], error: 'El archivo no tiene estudiantes debajo del encabezado.' }
  return { rows, error: null }
}

// ── Descargas ──────────────────────────────────────────────

const quote = (cell: string) => (/[;"\r\n]/.test(cell) ? `"${cell.replace(/"/g, '""')}"` : cell)

/** Baja un CSV (con BOM y «;» para que Excel en español lo abra bien). */
export function descargarCsv(filename: string, rows: string[][]) {
  const text = '﻿' + rows.map((r) => r.map(quote).join(';')).join('\r\n') + '\r\n'
  const url = URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8' }))
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000)
}

export function descargarPlantillaEstudiantes() {
  descargarCsv('plantilla-estudiantes.csv', [
    TEMPLATE_HEADERS,
    ['Diego Andrés', 'Mamani Peralta', '7777777', '2019-45088', 'Ingeniería de Sistemas', 'Desarrollo de software', 'carla.meneses@sistemas.edu.bo'],
    ['Ana María', 'Quispe Rojas', '8888888', '', 'Ingeniería de Sistemas', '', ''],
  ])
}
