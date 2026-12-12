export const ESTADOS_TESIS = [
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
export type EstadoTesis = (typeof ESTADOS_TESIS)[number];

export const MODALIDADES_TESIS = ['tesis', 'trabajo_investigacion', 'suficiencia_profesional'] as const;
export type ModalidadTesis = (typeof MODALIDADES_TESIS)[number];

/** Rol del docente dentro de una tesis. */
export const ROLES_TUTOR = ['asesor', 'coasesor', 'metodologo'] as const;
export type RolTutor = (typeof ROLES_TUTOR)[number];

/**
 * Estados que el asesor de la tesis puede fijar por su cuenta. El resto (tema aprobado,
 * jurado, defensa, resultado final) los decide coordinación.
 */
export const ESTADOS_ASESOR: readonly EstadoTesis[] = ['observada', 'en_desarrollo', 'en_revision'];

/** Cargo de cada miembro del jurado de una tesis. */
export const ROLES_JURADO = ['presidente', 'secretario', 'vocal'] as const;
export type RolJurado = (typeof ROLES_JURADO)[number];

/** Estados en los que la tesis ya pasó a jurado o más allá: el asesor no puede reabrirla. */
export const ESTADOS_POST_JURADO: readonly EstadoTesis[] = [
  'jurado',
  'sustentacion',
  'aprobada',
  'desaprobada',
  'archivada',
];
