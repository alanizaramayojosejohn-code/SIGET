/** Etapas documentales de una tesis. */
export const TIPOS_DOCUMENTO = ['perfil', 'proyecto'] as const;
export type TipoDocumento = (typeof TIPOS_DOCUMENTO)[number];

/**
 * Estados del documento de etapa. La fuente de verdad de la etapa es el documento;
 * el estado global de la tesis solo se usa para listados y filtros.
 */
export const ESTADOS_DOCUMENTO = [
  'en_desarrollo',
  'en_revision_tutor',
  'observado_tutor',
  'aprobado_tutor',
  'en_revision_jurado',
  'aprobado_jurado',
  'rechazado_jurado',
] as const;
export type EstadoDocumento = (typeof ESTADOS_DOCUMENTO)[number];

/** Estados en los que el estudiante puede subir una versión nueva. */
export const ESTADOS_SUBIDA_DOCUMENTO: readonly EstadoDocumento[] = [
  'en_desarrollo',
  'observado_tutor',
  'rechazado_jurado',
];

/** Origen del avance: contra una entrega programada del tutor o subida libre. */
export const ORIGENES_AVANCE = ['programada', 'libre'] as const;
export type OrigenAvance = (typeof ORIGENES_AVANCE)[number];

/** Una observación puede ser general (todo el documento) o anclada a una zona concreta. */
export const TIPOS_OBSERVACION = ['general', 'anclada'] as const;
export type TipoObservacion = (typeof TIPOS_OBSERVACION)[number];

/** Ciclo de vida de una observación. */
export const ESTADOS_OBSERVACION = ['abierta', 'atendida', 'resuelta', 'descartada'] as const;
export type EstadoObservacion = (typeof ESTADOS_OBSERVACION)[number];

/** Momento del dictamen: aprobación del tutor o voto del jurado. */
export const ETAPAS_DICTAMEN = ['tutor', 'jurado'] as const;
export type EtapaDictamen = (typeof ETAPAS_DICTAMEN)[number];

/** Decisión del tutor (aprueba u observa) o del jurado (aprueba o rechaza). */
export const DECISIONES_DICTAMEN = ['aprobado', 'observado', 'rechazado'] as const;
export type DecisionDictamen = (typeof DECISIONES_DICTAMEN)[number];

/** Roles que pueden observar un documento. */
export const ROLES_OBSERVADORES = ['docente', 'jurado', 'administrador'] as const;

/** Estados en los que una observación sigue pendiente de cierre. */
export const OBSERVACIONES_ABIERTAS: readonly string[] = ['abierta', 'atendida'];
