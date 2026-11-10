/** Columna de una exportación: título y cómo obtener el valor de cada fila. */
export interface ColumnaExport<T> {
  titulo: string
  valor: (fila: T) => string | number | null | undefined
  /** Ancho aproximado en caracteres (solo XLSX). */
  ancho?: number
}

/** Fecha y hora para los nombres de archivo: 2026-11-10_1530. */
function sello(): string {
  const d = new Date()
  const dos = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}_${dos(d.getHours())}${dos(d.getMinutes())}`
}

/** Baja una hoja de cálculo con un encabezado en negrita y una fila por elemento. */
export async function exportarXlsx<T>(nombre: string, hoja: string, columnas: ColumnaExport<T>[], filas: T[]) {
  const { default: writeXlsxFile } = await import('write-excel-file/browser')
  const encabezado = columnas.map((c) => ({ value: c.titulo, fontWeight: 'bold' as const }))
  const cuerpo = filas.map((f) =>
    columnas.map((c) => {
      const v = c.valor(f)
      return v === undefined || v === '' ? null : v
    }),
  )
  await writeXlsxFile([encabezado, ...cuerpo], {
    sheet: hoja.slice(0, 31),
    columns: columnas.map((c) => ({ width: c.ancho ?? 18 })),
    stickyRowsCount: 1,
  }).toFile(`${nombre}_${sello()}.xlsx`)
}

const escapar = (v: unknown) =>
  String(v ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')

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

/**
 * Abre el documento en una ventana lista para imprimir; el navegador permite guardarlo como PDF.
 * Así no hace falta una librería de PDF y el resultado respeta el formato institucional.
 */
export function imprimirDocumento(doc: DocumentoImprimible): boolean {
  const ventana = window.open('', '_blank', 'width=900,height=700')
  if (!ventana) return false
  const fecha = new Intl.DateTimeFormat('es-PE', { dateStyle: 'long', timeStyle: 'short' }).format(new Date())
  const datos = doc.datos?.length
    ? `<dl>${doc.datos.map(([k, v]) => `<dt>${escapar(k)}</dt><dd>${escapar(v)}</dd>`).join('')}</dl>`
    : ''
  const tabla = doc.columnas?.length
    ? `<table><thead><tr>${doc.columnas.map((c) => `<th>${escapar(c)}</th>`).join('')}</tr></thead><tbody>${(doc.filas ?? [])
        .map((f) => `<tr>${f.map((c) => `<td>${escapar(c ?? '—')}</td>`).join('')}</tr>`)
        .join('')}</tbody></table>`
    : ''
  const firmas = doc.firmas?.length
    ? `<div class="firmas">${doc.firmas.map((f) => `<div><span></span>${escapar(f)}</div>`).join('')}</div>`
    : ''
  ventana.document.write(`<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><title>${escapar(doc.titulo)}</title>
<style>
  @page { size: A4; margin: 18mm 16mm; }
  * { box-sizing: border-box; }
  @media screen { body { max-width: 900px; margin: 0 auto; padding: 28px; } }
  body { font-family: system-ui, -apple-system, 'Segoe UI', sans-serif; color: #0b1f3a; font-size: 11pt; margin: 0; }
  header { border-bottom: 2px solid #0b1f3a; padding-bottom: 8px; margin-bottom: 16px; }
  header p { margin: 0; font-size: 9pt; color: #4a5a70; text-transform: uppercase; letter-spacing: .06em; }
  h1 { font-size: 16pt; margin: 4px 0 2px; }
  h2 { font-size: 11pt; font-weight: normal; color: #4a5a70; margin: 0; }
  dl { display: grid; grid-template-columns: max-content 1fr; gap: 4px 16px; margin: 0 0 16px; }
  dt { font-weight: 600; } dd { margin: 0; }
  table { width: 100%; border-collapse: collapse; font-size: 9.5pt; }
  th, td { border: 1px solid #c9d3e0; padding: 5px 7px; text-align: left; vertical-align: top; }
  th { background: #eef3f9; }
  tr { page-break-inside: avoid; }
  .pie { margin-top: 16px; font-size: 10pt; }
  .firmas { display: flex; gap: 24px; margin-top: 64px; }
  .firmas div { flex: 1; text-align: center; font-size: 9.5pt; }
  .firmas span { display: block; border-top: 1px solid #0b1f3a; margin-bottom: 4px; }
  footer { margin-top: 24px; font-size: 8.5pt; color: #6b7a90; }
</style></head><body>
<header><p>SIGET · Escuela Profesional de Ingeniería de Sistemas</p><h1>${escapar(doc.titulo)}</h1>${
    doc.subtitulo ? `<h2>${escapar(doc.subtitulo)}</h2>` : ''
  }</header>
${datos}${tabla}${doc.pie ? `<p class="pie">${escapar(doc.pie)}</p>` : ''}${firmas}
<footer>Generado el ${escapar(fecha)}</footer>
<script>window.addEventListener('load', () => { window.focus(); window.print(); });<\/script>
</body></html>`)
  ventana.document.close()
  return true
}
