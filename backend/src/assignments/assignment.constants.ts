export const TASK_STATUSES = ['pendiente', 'entregado', 'observado', 'aprobado'] as const;
export type TaskStatus = (typeof TASK_STATUSES)[number];

/** Estados desde los que el estudiante puede subir (o volver a subir) un archivo. */
/** Extensiones admitidas como material de ayuda de una entrega: documentos e imágenes. */
export const MATERIAL_DOCUMENT_TYPES = ['pdf', 'docx', 'pptx', 'xlsx', 'zip'] as const;
export const MATERIAL_IMAGE_TYPES = ['png', 'jpg', 'jpeg', 'webp'] as const;
export const MATERIAL_TYPES = [...MATERIAL_DOCUMENT_TYPES, ...MATERIAL_IMAGE_TYPES] as const;
/** Cuántos archivos de ayuda admite una misma entrega. */
export const MAX_MATERIALS = 10;

export type MaterialKind = 'documento' | 'imagen';

/** Estados desde los que el estudiante puede subir (o volver a subir) un archivo. */
export const SUBMITTABLE: readonly TaskStatus[] = ['pendiente', 'observado'];
