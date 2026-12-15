import { OBSERVACIONES_ABIERTAS } from '../documentos/constantes.js';
import type { AvanceDocumento } from '../documentos/avance.entity.js';
import type { Asignacion } from './asignacion.entity.js';
import type { MaterialAsignacion } from './material-asignacion.entity.js';
import type { Tarea } from './tarea.entity.js';

export const vistaMaterial = (material: MaterialAsignacion) => ({
  id: material.id,
  nombreOriginal: material.nombreOriginal,
  tipoMime: material.tipoMime,
  tamanoBytes: material.tamanoBytes,
  tipo: material.tipo,
});

const porCreacion = (a: { creadoEn: Date; id: string }, b: { creadoEn: Date; id: string }) =>
  a.creadoEn.getTime() - b.creadoEn.getTime() || a.id.localeCompare(b.id);

/** Un avance que responde a la entrega: la versión del documento y su estado de revisión. */
const vistaAvanceDeTarea = (avance: AvanceDocumento, limite: Date) => ({
  id: avance.id,
  version: avance.version,
  etapa: avance.documento?.tipo ?? null,
  nombreOriginal: avance.nombreOriginal,
  tipoMime: avance.tipoMime,
  tamanoBytes: avance.tamanoBytes,
  comentario: avance.comentario,
  tardia: avance.creadoEn.getTime() > limite.getTime(),
  enviadoEn: avance.creadoEn,
  estadoRevision: avance.estadoRevision,
  observacionesAbiertas: (avance.observaciones ?? []).filter((o) => OBSERVACIONES_ABIERTAS.includes(o.estado)).length,
});

/** Observaciones de los avances de la entrega, de la más antigua a la más reciente. */
const vistaObservaciones = (avances: AvanceDocumento[]) =>
  avances
    .flatMap((avance) =>
      (avance.observaciones ?? []).map((o) => ({
        id: o.id,
        detalle: o.detalle,
        estado: o.estado,
        bloqueante: o.bloqueante,
        pagina: o.pagina,
        respuesta: o.respuesta,
        creadoEn: o.creadoEn,
        avanceId: avance.id,
        versionAvance: avance.version,
        autor: { id: o.autor.id, nombre: o.autor.nombre },
      })),
    )
    .sort(porCreacion);

/**
 * Vista de la entrega programada de un estudiante (necesita asignación + creador, tesis +
 * estudiante y avances con sus observaciones cargados). El estado de la entrega se deriva
 * del último avance: lo que sube el estudiante es un avance de su documento de etapa.
 */
export function vistaTarea(tarea: Tarea) {
  const fechaLimite = tarea.asignacion.venceEn;
  const avances = [...(tarea.avances ?? [])].sort(porCreacion);
  const vistos = avances.map((avance) => vistaAvanceDeTarea(avance, fechaLimite));
  const ultimo = vistos.at(-1) ?? null;
  return {
    id: tarea.id,
    estado: tarea.estado,
    venceEn: fechaLimite,
    vencida:
      (tarea.estado === 'pendiente' || tarea.estado === 'observado') && fechaLimite.getTime() < Date.now(),
    asignacion: {
      id: tarea.asignacion.id,
      titulo: tarea.asignacion.titulo,
      descripcion: tarea.asignacion.descripcion,
      creadoEn: tarea.asignacion.creadoEn,
      materiales: [...(tarea.asignacion.materiales ?? [])].sort(porCreacion).map(vistaMaterial),
    },
    tutor: { id: tarea.asignacion.creador.id, nombre: tarea.asignacion.creador.nombre },
    tesis: { id: tarea.tesis.id, codigo: tarea.tesis.codigo },
    estudiante: {
      id: tarea.tesis.estudiante.id,
      nombre: tarea.tesis.estudiante.nombre,
      codigoEstudiante: tarea.tesis.estudiante.codigoEstudiante,
    },
    avances: vistos,
    ultimoAvance: ultimo,
    observacionesAbiertas: ultimo?.observacionesAbiertas ?? 0,
    observaciones: vistaObservaciones(avances),
  };
}

/** Resumen de una entrega maestra con avance de sus tareas. */
export function vistaAsignacion(asignacion: Asignacion) {
  const tareas = asignacion.tareas ?? [];
  return {
    id: asignacion.id,
    titulo: asignacion.titulo,
    descripcion: asignacion.descripcion,
    venceEn: asignacion.venceEn,
    creadoEn: asignacion.creadoEn,
    creadoPor: { id: asignacion.creador.id, nombre: asignacion.creador.nombre },
    materiales: [...(asignacion.materiales ?? [])].sort(porCreacion).map(vistaMaterial),
    estadisticas: {
      total: tareas.length,
      entregadas: tareas.filter((tarea) => tarea.estado !== 'pendiente').length,
      aprobadas: tareas.filter((tarea) => tarea.estado === 'aprobado').length,
    },
  };
}
