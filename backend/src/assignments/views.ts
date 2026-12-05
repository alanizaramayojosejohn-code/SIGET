import { observationView, reviewView } from '../reviews/views.js';
import type { AssignmentMaterial } from './assignment-material.entity.js';
import type { Assignment } from './assignment.entity.js';
import type { Submission } from './submission.entity.js';
import type { Task } from './task.entity.js';

export const submissionView = (s: Submission) => ({
  id: s.id,
  version: s.version,
  originalName: s.originalName,
  mimeType: s.mimeType,
  sizeBytes: s.sizeBytes,
  comment: s.comment,
  late: s.late,
  submittedAt: s.createdAt,
});

export const materialView = (m: AssignmentMaterial) => ({
  id: m.id,
  originalName: m.originalName,
  mimeType: m.mimeType,
  sizeBytes: m.sizeBytes,
  kind: m.kind,
});

const byCreation = (a: { createdAt: Date; id: string }, b: { createdAt: Date; id: string }) =>
  a.createdAt.getTime() - b.createdAt.getTime() || a.id.localeCompare(b.id);

/**
 * Orden cronológico estable. Los registros creados en una misma transacción comparten `createdAt`,
 * así que se desempata por el id (UUIDv7, que crece con el tiempo de creación).
 */
const chronological = (a: { createdAt: Date; id: string }, b: { createdAt: Date; id: string }) =>
  a.createdAt.getTime() - b.createdAt.getTime() || a.id.localeCompare(b.id);

const byVersion = (a: Submission, b: Submission) => a.version - b.version;

/**
 * Vista de una tarea de estudiante (necesita assignment+creator, thesis+student y submissions cargados).
 * Si además vienen cargadas `reviews` y `observations` (detalle) se incluyen completas; en los
 * listados solo se informa cuántas observaciones siguen pendientes (`openObservations`).
 */
export function taskView(t: Task & { openObservations?: number }) {
  const submissions = [...t.submissions].sort(byVersion).map(submissionView);
  const dueAt = t.assignment.dueAt;
  return {
    id: t.id,
    status: t.status,
    dueAt,
    overdue: (t.status === 'pendiente' || t.status === 'observado') && dueAt.getTime() < Date.now(),
    assignment: {
      id: t.assignment.id,
      title: t.assignment.title,
      description: t.assignment.description,
      createdAt: t.assignment.createdAt,
      materials: [...(t.assignment.materials ?? [])].sort(byCreation).map(materialView),
    },
    tutor: { id: t.assignment.creator.id, name: t.assignment.creator.name },
    thesis: { id: t.thesis.id, code: t.thesis.codigo },
    student: {
      id: t.thesis.estudiante.id,
      name: t.thesis.estudiante.name,
      studentCode: t.thesis.estudiante.studentCode,
    },
    submissions,
    latestSubmission: submissions.at(-1) ?? null,
    openObservations: t.openObservations ?? t.observations?.filter((o) => !o.resolved).length ?? 0,
    ...(t.reviews && t.observations
      ? {
          reviews: [...t.reviews].sort(chronological).map(reviewView),
          observations: [...t.observations].sort(chronological).map((o) => observationView(o, t.assignment.title)),
        }
      : {}),
  };
}

/** Resumen de una entrega maestra con avance de sus tareas. */
export function assignmentView(a: Assignment) {
  const tasks = a.tasks ?? [];
  return {
    id: a.id,
    title: a.title,
    description: a.description,
    dueAt: a.dueAt,
    createdAt: a.createdAt,
    createdBy: { id: a.creator.id, name: a.creator.name },
    materials: [...(a.materials ?? [])].sort(byCreation).map(materialView),
    stats: {
      total: tasks.length,
      submitted: tasks.filter((t) => t.status !== 'pendiente').length,
      approved: tasks.filter((t) => t.status === 'aprobado').length,
    },
  };
}
