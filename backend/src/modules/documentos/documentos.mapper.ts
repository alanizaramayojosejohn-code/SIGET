import type { AvanceDocumento } from './avance.entity.js';
import { OBSERVACIONES_ABIERTAS as ABIERTAS } from './constantes.js';
import type { DictamenDocumento } from './dictamen.entity.js';
import type { DocumentoTesis } from './documento.entity.js';
import type { ObservacionAvance } from './observacion-avance.entity.js';

export const porVersion = (a: AvanceDocumento, b: AvanceDocumento) => a.version - b.version;

export function vistaObservacion(o: ObservacionAvance) {
  return {
    id: o.id,
    detail: o.detail,
    kind: o.kind,
    page: o.page,
    anchor: o.anchor,
    blocking: o.blocking,
    status: o.status,
    reply: o.reply,
    repliedAt: o.repliedAt,
    resolvedAt: o.resolvedAt,
    createdAt: o.createdAt,
    author: { id: o.author.id, name: o.author.name },
    resolver: o.resolver ? { id: o.resolver.id, name: o.resolver.name } : null,
  };
}

export function vistaAvance(a: AvanceDocumento) {
  const observaciones = [...(a.observations ?? [])].sort(
    (x, y) => x.createdAt.getTime() - y.createdAt.getTime() || x.id.localeCompare(y.id),
  );
  return {
    id: a.id,
    version: a.version,
    originalName: a.originalName,
    mimeType: a.mimeType,
    sizeBytes: a.sizeBytes,
    comment: a.comment,
    origen: a.origen,
    taskId: a.taskId,
    uploadedAt: a.createdAt,
    openObservations: observaciones.filter((o) => ABIERTAS.includes(o.status)).length,
    observations: observaciones.map(vistaObservacion),
  };
}

const vistaDictamen = (d: DictamenDocumento) => ({
  id: d.id,
  stage: d.stage,
  decision: d.decision,
  comment: d.comment,
  createdAt: d.createdAt,
  actor: { id: d.actor.id, name: d.actor.name, role: d.actor.role },
});

export function vistaDocumento(doc: DocumentoTesis, totalJurado: number) {
  const avances = [...(doc.avances ?? [])].sort(porVersion);
  const ultimo = avances.at(-1) ?? null;
  const dictamenes = [...(doc.dictamenes ?? [])].sort(
    (a, b) => a.createdAt.getTime() - b.createdAt.getTime() || a.id.localeCompare(b.id),
  );
  const decisionTutor = [...dictamenes].reverse().find((d) => d.stage === 'tutor') ?? null;
  const votosJurado = doc.approvedAdvanceId
    ? dictamenes.filter((d) => d.stage === 'jurado' && d.advanceId === doc.approvedAdvanceId)
    : [];
  const aprobaciones = votosJurado.filter((v) => v.decision === 'aprobado').length;
  const rechazos = votosJurado.filter((v) => v.decision === 'rechazado').length;
  return {
    id: doc.id,
    tipo: doc.tipo,
    estado: doc.estado,
    currentVersion: doc.currentVersion,
    approvedAdvanceId: doc.approvedAdvanceId,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
    avances: avances.map(vistaAvance),
    latestAdvance: ultimo ? vistaAvance(ultimo) : null,
    openObservations: avances
      .flatMap((a) => a.observations ?? [])
      .filter((o) => ABIERTAS.includes(o.status)).length,
    tutorDecision: decisionTutor ? vistaDictamen(decisionTutor) : null,
    jury: {
      total: totalJurado,
      votes: votosJurado.length,
      approvals: aprobaciones,
      rejections: rechazos,
      result:
        aprobaciones > totalJurado / 2
          ? 'aprobado'
          : rechazos > totalJurado / 2
            ? 'rechazado'
            : votosJurado.length >= totalJurado
              ? 'desempate'
              : 'pendiente',
      decisions: votosJurado.map(vistaDictamen),
    },
  };
}
