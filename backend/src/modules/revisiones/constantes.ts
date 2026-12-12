export const REVIEW_DECISIONS = ['aprobado', 'observado'] as const;
export type ReviewDecision = (typeof REVIEW_DECISIONS)[number];
