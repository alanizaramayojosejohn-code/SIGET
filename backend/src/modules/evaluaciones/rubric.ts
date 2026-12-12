export interface Criterion {
  id: string;
  name: string;
  /** Peso porcentual en la nota final (los cinco suman 100). */
  weight: number;
}

/** Rúbrica de evaluación del informe final; los mismos criterios que muestra el frontend. */
export const RUBRIC: readonly Criterion[] = [
  { id: 'c1', name: 'Planteamiento del problema', weight: 20 },
  { id: 'c2', name: 'Marco teórico', weight: 20 },
  { id: 'c3', name: 'Metodología', weight: 25 },
  { id: 'c4', name: 'Resultados y discusión', weight: 25 },
  { id: 'c5', name: 'Redacción y formato', weight: 10 },
];

export const MAX_SCORE = 20;
/** Nota mínima para poder aprobar. */
export const PASSING_SCORE = 11;

export const VERDICTS = ['aprobado', 'observado', 'desaprobado'] as const;
export type Verdict = (typeof VERDICTS)[number];

export type Scores = Record<string, number>;

const round1 = (n: number) => Math.round(n * 10) / 10;

/** Promedio ponderado de los criterios ya calificados; `null` si no hay ninguno. */
export function partialScore(scores: Scores): number | null {
  const scored = RUBRIC.filter((c) => typeof scores[c.id] === 'number');
  if (!scored.length) return null;
  const weight = scored.reduce((sum, c) => sum + c.weight, 0);
  return round1(scored.reduce((sum, c) => sum + scores[c.id] * c.weight, 0) / weight);
}

export const isComplete = (scores: Scores) => RUBRIC.every((c) => typeof scores[c.id] === 'number');

/** Resultado de la tesis cuando los tres miembros del jurado ya dictaminaron. */
export function outcomeOf(verdicts: Verdict[]): 'sustentacion' | 'observada' | 'desaprobada' {
  if (verdicts.filter((v) => v === 'desaprobado').length >= 2) return 'desaprobada';
  if (verdicts.every((v) => v === 'aprobado')) return 'sustentacion';
  return 'observada';
}
