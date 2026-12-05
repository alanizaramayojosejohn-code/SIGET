export const ESTADOS_TAREA = ['pendiente', 'entregado', 'observado', 'aprobado'] as const;
export type EstadoTarea = (typeof ESTADOS_TAREA)[number];

/** Extensiones admitidas como material de ayuda de una entrega. */
export const TIPOS_MATERIAL_DOCUMENTO = ['pdf', 'docx', 'pptx', 'xlsx', 'zip'] as const;
export const TIPOS_MATERIAL_IMAGEN = ['png', 'jpg', 'jpeg', 'webp'] as const;
export const TIPOS_MATERIAL = [...TIPOS_MATERIAL_DOCUMENTO, ...TIPOS_MATERIAL_IMAGEN] as const;

/** Cuántos archivos de ayuda admite una misma entrega. */
export const MAX_MATERIALES = 10;

export type TipoMaterial = 'documento' | 'imagen';

/** Estados desde los que el estudiante puede subir (o volver a subir) un archivo. */
export const ENTREGABLE: readonly EstadoTarea[] = ['pendiente', 'observado'];
