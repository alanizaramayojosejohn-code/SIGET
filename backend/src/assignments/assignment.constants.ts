export const TASK_STATUSES = ['pendiente', 'entregado', 'observado', 'aprobado'] as const;
export type TaskStatus = (typeof TASK_STATUSES)[number];

/** Estados desde los que el estudiante puede subir (o volver a subir) un archivo. */
export const SUBMITTABLE: readonly TaskStatus[] = ['pendiente', 'observado'];
