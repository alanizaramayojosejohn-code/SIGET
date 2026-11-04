export const THESIS_STATUSES = [
  'propuesta',
  'observada',
  'tema_aprobado',
  'en_desarrollo',
  'en_revision',
  'jurado',
  'sustentacion',
  'aprobada',
  'desaprobada',
  'archivada',
] as const;
export type ThesisStatus = (typeof THESIS_STATUSES)[number];

export const THESIS_MODALITIES = ['tesis', 'trabajo_investigacion', 'suficiencia_profesional'] as const;
export type ThesisModality = (typeof THESIS_MODALITIES)[number];

/** Rol del docente dentro de una tesis. */
export const TUTOR_ROLES = ['asesor', 'coasesor', 'metodologo'] as const;
export type TutorRole = (typeof TUTOR_ROLES)[number];

/**
 * Estados que el asesor de la tesis puede fijar por su cuenta. El resto (tema aprobado,
 * jurado, sustentación, resultado final) los decide coordinación.
 */
export const ASESOR_STATUSES: readonly ThesisStatus[] = ['observada', 'en_desarrollo', 'en_revision'];

/** Cargo de cada miembro del jurado de una tesis. */
export const JURY_ROLES = ['presidente', 'secretario', 'vocal'] as const;
export type JuryRole = (typeof JURY_ROLES)[number];

/** Estados en los que la tesis ya pasó a jurado o más allá: el asesor no puede reabrirla. */
export const POST_JURY_STATUSES: readonly ThesisStatus[] = [
  'jurado',
  'sustentacion',
  'aprobada',
  'desaprobada',
  'archivada',
];
