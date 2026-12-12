/**
 * Tipos del paquete `mammoth` para el build de navegador (no incluye declaraciones propias).
 * Solo se usa `convertToHtml` con un `arrayBuffer`, que es lo que necesita el visor de DOCX.
 */
declare module 'mammoth/mammoth.browser.js' {
  export interface ResultadoConversion {
    value: string
    messages: Array<{ type: string; message: string }>
  }
  export function convertToHtml(input: {
    arrayBuffer: ArrayBuffer
  }): Promise<ResultadoConversion>
}
