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

/** Cuántos miembros tiene el tribunal de una tesis (todos al mismo nivel, sin cargos). */
export const TAMANO_TRIBUNAL = 3;

/** Estados en los que la tesis ya pasó a jurado o más allá: el asesor no puede reabrirla. */
export const ESTADOS_POST_JURADO: readonly EstadoTesis[] = [
  'jurado',
  'sustentacion',
  'aprobada',
  'desaprobada',
  'archivada',
];
