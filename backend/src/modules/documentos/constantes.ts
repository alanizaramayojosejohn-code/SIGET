/** Etapas documentales de una tesis. */
export const TIPOS_DOCUMENTO = ['perfil', 'proyecto'] as const;
export type TipoDocumento = (typeof TIPOS_DOCUMENTO)[number];

/**
 * Estados del documento de etapa. La fuente de verdad de la etapa es el documento;
 * el estado global de la tesis solo se usa para listados y filtros. `en_desarrollo` es
 * el trabajo en borradores (avances); los demás siguen el último envío formal.
 */
export const ESTADOS_DOCUMENTO = [
  'en_desarrollo',
  'en_designacion',
  'en_revision_jurado',
  'aprobado_jurado',
  'observado_jurado',
] as const;
export type EstadoDocumento = (typeof ESTADOS_DOCUMENTO)[number];

/** Estados en los que el estudiante puede enviar formalmente una versión a los tribunales. */
export const ESTADOS_ENVIABLE_DOCUMENTO: readonly EstadoDocumento[] = ['en_desarrollo', 'observado_jurado'];

/** Estado de un envío formal: espera tribunales, está con ellos, lo observaron o lo aprobaron. */
export const ESTADOS_ENVIO = ['en_designacion', 'en_revision_jurado', 'observado', 'aprobado'] as const;
export type EstadoEnvio = (typeof ESTADOS_ENVIO)[number];

/** Origen del avance: contra una entrega programada del tutor o subida libre. */
export const ORIGENES_AVANCE = ['programada', 'libre'] as const;
export type OrigenAvance = (typeof ORIGENES_AVANCE)[number];

/** Una observación puede ser general (todo el documento) o anclada a una zona concreta. */
export const TIPOS_OBSERVACION = ['general', 'anclada'] as const;
export type TipoObservacion = (typeof TIPOS_OBSERVACION)[number];

/** Ciclo de vida de una observación. */
export const ESTADOS_OBSERVACION = ['abierta', 'atendida', 'resuelta', 'descartada'] as const;
export type EstadoObservacion = (typeof ESTADOS_OBSERVACION)[number];

/** Voto del tribunal sobre un envío formal: aprueba u observa. */
export const DECISIONES_DICTAMEN = ['aprobado', 'observado'] as const;
export type DecisionDictamen = (typeof DECISIONES_DICTAMEN)[number];

/** Resultado de la revisión del tutor sobre un avance. */
export const ESTADOS_REVISION_AVANCE = ['pendiente', 'revisado', 'observado'] as const;
export type EstadoRevisionAvance = (typeof ESTADOS_REVISION_AVANCE)[number];

/** Roles que pueden observar un documento. */
export const ROLES_OBSERVADORES = ['docente', 'jurado', 'administrador'] as const;

/** Estados en los que una observación sigue pendiente de cierre. */
export const OBSERVACIONES_ABIERTAS: readonly string[] = ['abierta', 'atendida'];
