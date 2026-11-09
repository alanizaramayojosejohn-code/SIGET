import { BadRequestException } from '@nestjs/common';

/** Tipos de archivo admitidos: extensión → tipo MIME y firma inicial del contenido. */
export const ALLOWED_FILES: Record<string, { mime: string; magic: Buffer }> = {
  pdf: { mime: 'application/pdf', magic: Buffer.from('%PDF-') },
  docx: {
    mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    magic: Buffer.from([0x50, 0x4b, 0x03, 0x04]),
  },
  zip: { mime: 'application/zip', magic: Buffer.from([0x50, 0x4b, 0x03, 0x04]) },
  pptx: {
    mime: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    magic: Buffer.from([0x50, 0x4b, 0x03, 0x04]),
  },
  xlsx: {
    mime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    magic: Buffer.from([0x50, 0x4b, 0x03, 0x04]),
  },
  png: { mime: 'image/png', magic: Buffer.from([0x89, 0x50, 0x4e, 0x47]) },
  jpg: { mime: 'image/jpeg', magic: Buffer.from([0xff, 0xd8, 0xff]) },
  jpeg: { mime: 'image/jpeg', magic: Buffer.from([0xff, 0xd8, 0xff]) },
  webp: { mime: 'image/webp', magic: Buffer.from('RIFF') },
};

/** Nombre de archivo seguro: sin rutas ni caracteres de control, y corregida la codificación de multer. */
export function cleanFileName(raw: string): string {
  const utf8 = Buffer.from(raw, 'latin1').toString('utf8');
  const base = Array.from(utf8, (c) => (c === '/' || c === '\\' || c.charCodeAt(0) < 32 ? '_' : c)).join('').trim();
  return base.slice(-255) || 'archivo';
}

export interface ValidatedUpload {
  originalName: string;
  extension: string;
  mime: string;
}

/**
 * Valida un archivo subido: que exista, que su extensión esté entre las `allowed` y que el contenido
 * coincida con esa extensión (se mira la firma del archivo, no el tipo que declara el cliente).
 */
export function validateUpload(file: Express.Multer.File | undefined, allowed: readonly string[]): ValidatedUpload {
  if (!file) throw new BadRequestException('Adjunta un archivo en el campo "file"');

  const originalName = cleanFileName(file.originalname);
  const extension = originalName.split('.').pop()?.toLowerCase() ?? '';
  const type = allowed.includes(extension) ? ALLOWED_FILES[extension] : undefined;
  if (!type) {
    throw new BadRequestException(`Solo se admiten archivos ${allowed.map((e) => e.toUpperCase()).join(', ')}`);
  }
  if (!file.size || !file.buffer.subarray(0, type.magic.length).equals(type.magic)) {
    throw new BadRequestException(`El contenido no corresponde a un archivo .${extension} válido`);
  }
  return { originalName, extension, mime: type.mime };
}
