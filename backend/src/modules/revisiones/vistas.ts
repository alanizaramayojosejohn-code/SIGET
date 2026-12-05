import type { Observacion } from './entities/observacion.entity.js';
import type { Revision } from './entities/revision.entity.js';

export const vistaRevision = (revision: Revision) => ({
  id: revision.id,
  decision: revision.decision,
  comment: revision.comment,
  submissionVersion: revision.submission.version,
  reviewer: { id: revision.reviewer.id, name: revision.reviewer.name },
  createdAt: revision.createdAt,
});

/** Observación con su revisión (y la versión revisada) cargadas. */
export const vistaObservacion = (observacion: Observacion, tituloTarea: string) => ({
  id: observacion.id,
  detail: observacion.detail,
  resolved: observacion.resolved,
  resolvedAt: observacion.resolvedAt,
  createdAt: observacion.createdAt,
  submissionVersion: observacion.review.submission.version,
  author: { id: observacion.review.reviewer.id, name: observacion.review.reviewer.name },
  task: { id: observacion.taskId, title: tituloTarea },
});
