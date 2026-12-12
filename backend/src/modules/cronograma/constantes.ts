/** Eventos que se guardan: reuniones con un estudiante e hitos globales del periodo. */
export const EVENT_KINDS = ['reunion', 'hito'] as const;
export type EventKind = (typeof EVENT_KINDS)[number];
