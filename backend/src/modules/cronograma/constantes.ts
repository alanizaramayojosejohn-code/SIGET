/** Eventos que se guardan: reuniones con un estudiante e hitos globales del periodo. */
export const TIPOS_EVENTO = ['reunion', 'hito'] as const;
export type TipoEvento = (typeof TIPOS_EVENTO)[number];
