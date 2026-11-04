export const TASK_STATUSES = ['pendiente', 'entregado', 'observado', 'aprobado'] as const;
export type TaskStatus = (typeof TASK_STATUSES)[number];

/** Estados desde los que el estudiante puede subir (o volver a subir) un archivo. */
export const SUBMITTABLE: readonly TaskStatus[] = ['pendiente', 'observado'];

/** Tipos de archivo admitidos: extensión → tipo MIME y firma inicial del contenido. */
export const ALLOWED_FILES: Record<string, { mime: string; magic: Buffer }> = {
  pdf: { mime: 'application/pdf', magic: Buffer.from('%PDF-') },
  docx: {
    mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    magic: Buffer.from([0x50, 0x4b, 0x03, 0x04]),
  },
  zip: { mime: 'application/zip', magic: Buffer.from([0x50, 0x4b, 0x03, 0x04]) },
};
