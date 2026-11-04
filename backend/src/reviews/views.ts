import type { Observation } from './observation.entity.js';
import type { Review } from './review.entity.js';

export const reviewView = (r: Review) => ({
  id: r.id,
  decision: r.decision,
  comment: r.comment,
  submissionVersion: r.submission.version,
  reviewer: { id: r.reviewer.id, name: r.reviewer.name },
  createdAt: r.createdAt,
});

/** Observación con su revisión (y la versión revisada) cargadas. */
export const observationView = (o: Observation, taskTitle: string) => ({
  id: o.id,
  detail: o.detail,
  resolved: o.resolved,
  resolvedAt: o.resolvedAt,
  createdAt: o.createdAt,
  submissionVersion: o.review.submission.version,
  author: { id: o.review.reviewer.id, name: o.review.reviewer.name },
  task: { id: o.taskId, title: taskTitle },
});
