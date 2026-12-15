import { ErrorSolicitudInvalida } from '../../core/http/errores.js';

/** Tipos de archivo admitidos: extensión → tipo MIME y firma inicial del contenido. */
export const ARCHIVOS_PERMITIDOS: Record<string, { mime: string; firma: Buffer }> = {
  pdf: { mime: 'application/pdf', firma: Buffer.from('%PDF-') },
  docx: {
    mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    firma: Buffer.from([0x50, 0x4b, 0x03, 0x04]),
  },
  zip: { mime: 'application/zip', firma: Buffer.from([0x50, 0x4b, 0x03, 0x04]) },
  pptx: {
    mime: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    firma: Buffer.from([0x50, 0x4b, 0x03, 0x04]),
  },
  xlsx: {
    mime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    firma: Buffer.from([0x50, 0x4b, 0x03, 0x04]),
  },
  png: { mime: 'image/png', firma: Buffer.from([0x89, 0x50, 0x4e, 0x47]) },
  jpg: { mime: 'image/jpeg', firma: Buffer.from([0xff, 0xd8, 0xff]) },
  jpeg: { mime: 'image/jpeg', firma: Buffer.from([0xff, 0xd8, 0xff]) },
  webp: { mime: 'image/webp', firma: Buffer.from('RIFF') },
};

/** Nombre de archivo seguro: sin rutas ni caracteres de control, y corregida la codificación de multer. */
export function limpiarNombreArchivo(bruto: string): string {
  const utf8 = Buffer.from(bruto, 'latin1').toString('utf8');
  const base = Array.from(utf8, (c) => (c === '/' || c === '\\' || c.charCodeAt(0) < 32 ? '_' : c))
    .join('')
    .trim();
  return base.slice(-255) || 'archivo';
}

export interface SubidaValidada {
  nombreOriginal: string;
  extension: string;
  mime: string;
}

/**
 * Valida un archivo subido: que exista, que su extensión esté entre las `permitidas` y que el
 * contenido coincida con esa extensión (se mira la firma del archivo, no el tipo que declara el cliente).
 */
export function validarSubida(
  archivo: Express.Multer.File | undefined,
  permitidas: readonly string[],
): SubidaValidada {
  if (!archivo) throw new ErrorSolicitudInvalida('Adjunta un archivo en el campo "file"');

  const nombreOriginal = limpiarNombreArchivo(archivo.originalname);
  const extension = nombreOriginal.split('.').pop()?.toLowerCase() ?? '';
  const tipo = permitidas.includes(extension) ? ARCHIVOS_PERMITIDOS[extension] : undefined;
  if (!tipo) {
    throw new ErrorSolicitudInvalida(`Solo se admiten archivos ${permitidas.map((e) => e.toUpperCase()).join(', ')}`);
  }
  if (!archivo.size || !archivo.buffer.subarray(0, tipo.firma.length).equals(tipo.firma)) {
    throw new ErrorSolicitudInvalida(`El contenido no corresponde a un archivo .${extension} válido`);
  }
  return { nombreOriginal, extension, mime: tipo.mime };
}
