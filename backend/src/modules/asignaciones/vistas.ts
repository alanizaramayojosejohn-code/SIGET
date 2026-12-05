import type { Observation as Observacion } from '../../reviews/observation.entity.js';
import type { Review as Revision } from '../../reviews/review.entity.js';
import type { Assignment } from '../../assignments/assignment.entity.js';
import type { Envio } from '../../assignments/envio.entity.js';
import type { AssignmentMaterial } from '../../assignments/assignment-material.entity.js';
import type { Task } from '../../assignments/task.entity.js';

export const vistaEnvio = (envio: Envio) => ({
  id: envio.id,
  version: envio.version,
  originalName: envio.originalName,
  mimeType: envio.mimeType,
  sizeBytes: envio.sizeBytes,
  comment: envio.comment,
  late: envio.late,
  submittedAt: envio.createdAt,
});

export const vistaMaterial = (material: AssignmentMaterial) => ({
  id: material.id,
  originalName: material.originalName,
  mimeType: material.mimeType,
  sizeBytes: material.sizeBytes,
  kind: material.kind,
});

const porCreacion = (a: { createdAt: Date; id: string }, b: { createdAt: Date; id: string }) =>
  a.createdAt.getTime() - b.createdAt.getTime() || a.id.localeCompare(b.id);

const porVersion = (a: Envio, b: Envio) => a.version - b.version;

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

/**
 * Vista de una tarea de estudiante (necesita asignación+creador, tesis+estudiante y envíos cargados).
 * Si además vienen cargadas `reviews` y `observations` (detalle) se incluyen completas; en los
 * listados solo se informa cuántas observaciones siguen pendientes (`openObservations`).
 */
export function vistaTarea(tarea: Task & { observacionesAbiertas?: number }) {
  const envios = [...tarea.submissions].sort(porVersion).map(vistaEnvio);
  const fechaLimite = tarea.assignment.dueAt;
  return {
    id: tarea.id,
    status: tarea.status,
    dueAt: fechaLimite,
    overdue:
      (tarea.status === 'pendiente' || tarea.status === 'observado') && fechaLimite.getTime() < Date.now(),
    assignment: {
      id: tarea.assignment.id,
      title: tarea.assignment.title,
      description: tarea.assignment.description,
      createdAt: tarea.assignment.createdAt,
      materials: [...(tarea.assignment.materials ?? [])].sort(porCreacion).map(vistaMaterial),
    },
    tutor: { id: tarea.assignment.creator.id, name: tarea.assignment.creator.name },
    thesis: { id: tarea.thesis.id, code: tarea.thesis.codigo },
    student: {
      id: tarea.thesis.estudiante.id,
      name: tarea.thesis.estudiante.name,
      studentCode: tarea.thesis.estudiante.studentCode,
    },
    submissions: envios,
    latestSubmission: envios.at(-1) ?? null,
    openObservations: tarea.observacionesAbiertas ?? tarea.observations?.filter((o) => !o.resolved).length ?? 0,
    ...(tarea.reviews && tarea.observations
      ? {
          reviews: [...tarea.reviews].sort(porCreacion).map(vistaRevision),
          observations: [...tarea.observations]
            .sort(porCreacion)
            .map((observacion) => vistaObservacion(observacion, tarea.assignment.title)),
        }
      : {}),
  };
}

/** Resumen de una entrega maestra con avance de sus tareas. */
export function vistaAsignacion(asignacion: Assignment) {
  const tareas = asignacion.tasks ?? [];
  return {
    id: asignacion.id,
    title: asignacion.title,
    description: asignacion.description,
    dueAt: asignacion.dueAt,
    createdAt: asignacion.createdAt,
    createdBy: { id: asignacion.creator.id, name: asignacion.creator.name },
    materials: [...(asignacion.materials ?? [])].sort(porCreacion).map(vistaMaterial),
    stats: {
      total: tareas.length,
      submitted: tareas.filter((tarea) => tarea.status !== 'pendiente').length,
      approved: tareas.filter((tarea) => tarea.status === 'aprobado').length,
    },
  };
}
