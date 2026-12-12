export const MODALIDADES_DEFENSA = ['presencial', 'virtual'] as const;
export type ModalidadDefensa = (typeof MODALIDADES_DEFENSA)[number];

export const ESTADOS_DEFENSA = ['programada', 'realizada'] as const;
export type EstadoDefensa = (typeof ESTADOS_DEFENSA)[number];

export const DURACION_DEFENSA_MINUTOS = 120;

export const RESULTADOS_DEFENSA = ['aprobado', 'desaprobado'] as const;
export type ResultadoDefensa = (typeof RESULTADOS_DEFENSA)[number];

export { PASSING_SCORE as NOTA_APROBATORIA } from '../evaluaciones/rubric.js';

/** Una defensa puede reprogramarse como máximo dos veces. */
export const MAX_REPROGRAMACIONES_DEFENSA = 2;
