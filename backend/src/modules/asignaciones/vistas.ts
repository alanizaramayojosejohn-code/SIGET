import { OBSERVACIONES_ABIERTAS } from '../documentos/constantes.js';
import type { AvanceDocumento } from '../documentos/avance.entity.js';
import type { Assignment } from './asignacion.entity.js';
import type { AssignmentMaterial } from './material-asignacion.entity.js';
import type { Task } from './tarea.entity.js';

export const vistaMaterial = (material: AssignmentMaterial) => ({
  id: material.id,
  originalName: material.originalName,
  mimeType: material.mimeType,
  sizeBytes: material.sizeBytes,
  kind: material.kind,
});

const porCreacion = (a: { createdAt: Date; id: string }, b: { createdAt: Date; id: string }) =>
  a.createdAt.getTime() - b.createdAt.getTime() || a.id.localeCompare(b.id);

/** Un avance que responde a la entrega: la versión del documento y su estado de revisión. */
const vistaAvanceDeTarea = (avance: AvanceDocumento, limite: Date) => ({
  id: avance.id,
  version: avance.version,
  stage: avance.document?.tipo ?? null,
  originalName: avance.originalName,
  mimeType: avance.mimeType,
  sizeBytes: avance.sizeBytes,
  comment: avance.comment,
  late: avance.createdAt.getTime() > limite.getTime(),
  submittedAt: avance.createdAt,
  reviewStatus: avance.reviewStatus,
  openObservations: (avance.observations ?? []).filter((o) => OBSERVACIONES_ABIERTAS.includes(o.status)).length,
});

/** Observaciones de los avances de la entrega, de la más antigua a la más reciente. */
const vistaObservaciones = (avances: AvanceDocumento[]) =>
  avances
    .flatMap((avance) =>
      (avance.observations ?? []).map((o) => ({
        id: o.id,
        detail: o.detail,
        status: o.status,
        blocking: o.blocking,
        page: o.page,
        reply: o.reply,
        createdAt: o.createdAt,
        advanceId: avance.id,
        advanceVersion: avance.version,
        author: { id: o.author.id, name: o.author.name },
      })),
    )
    .sort(porCreacion);

/**
 * Vista de la entrega programada de un estudiante (necesita asignación + creador, tesis +
 * estudiante y avances con sus observaciones cargados). El estado de la entrega se deriva
 * del último avance: lo que sube el estudiante es un avance de su documento de etapa.
 */
export function vistaTarea(tarea: Task) {
  const fechaLimite = tarea.assignment.dueAt;
  const avances = [...(tarea.avances ?? [])].sort(porCreacion);
  const vistos = avances.map((avance) => vistaAvanceDeTarea(avance, fechaLimite));
  const ultimo = vistos.at(-1) ?? null;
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
    advances: vistos,
    latestAdvance: ultimo,
    openObservations: ultimo?.openObservations ?? 0,
    observations: vistaObservaciones(avances),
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
