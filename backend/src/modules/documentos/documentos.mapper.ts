import type { AvanceDocumento } from './avance.entity.js';
import { ESTADOS_ENVIABLE_DOCUMENTO, OBSERVACIONES_ABIERTAS as ABIERTAS } from './constantes.js';
import type { DocumentoTesis } from './documento.entity.js';
import type { EnvioFormal } from './envio.entity.js';
import type { ObservacionAvance } from './observacion-avance.entity.js';
import type { VotoEnvio } from './voto-envio.entity.js';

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
    reviewStatus: a.reviewStatus,
    reviewedAt: a.reviewedAt,
    openObservations: observaciones.filter((o) => ABIERTAS.includes(o.status)).length,
    observations: observaciones.map(vistaObservacion),
  };
}

const vistaVoto = (v: VotoEnvio) => ({
  id: v.id,
  stage: 'jurado' as const,
  decision: v.decision,
  comment: v.comment,
  checklist: v.checklist ?? null,
  createdAt: v.createdAt,
  actor: { id: v.actor.id, name: v.actor.name, role: v.actor.role },
});

const vistaEnvio = (e: EnvioFormal) => ({
  id: e.id,
  version: e.version,
  status: e.estado,
  advanceId: e.advanceId,
  sentAt: e.createdAt,
});

const porVersionEnvio = (a: EnvioFormal, b: EnvioFormal) => a.version - b.version;

/**
 * `juradoIds` son los miembros vigentes del tribunal: si se reemplazó a alguien durante la
 * ronda, sus votos anteriores ya no cuentan. `conAsesor` indica si el estudiante tiene asesor:
 * con asesor solo se puede enviar un avance que él ya aprobó; sin asesor se envía directo.
 */
export function vistaDocumento(doc: DocumentoTesis, juradoIds: string[], conAsesor: boolean) {
  const totalJurado = juradoIds.length;
  const avances = [...(doc.avances ?? [])].sort(porVersion);
  const envios = [...(doc.envios ?? [])].sort(porVersionEnvio);
  const ultimoEnvio = envios.at(-1) ?? null;
  const enviados = new Map(envios.map((e) => [e.advanceId, e.version]));

  const votos = (ultimoEnvio?.votos ?? []).filter((v) => juradoIds.includes(v.actorId));
  /** Votos de la ronda anterior (la que se devolvió): sirven para precargar la nueva revisión. */
  const votosPrevios = (envios.at(-2)?.votos ?? []).filter((v) => juradoIds.includes(v.actorId));
  const aprobaciones = votos.filter((v) => v.decision === 'aprobado').length;
  const observaciones = votos.filter((v) => v.decision === 'observado').length;

  const enviable = ESTADOS_ENVIABLE_DOCUMENTO.includes(doc.estado);
  const avanceEnviable = (a: AvanceDocumento) =>
    enviable &&
    !enviados.has(a.id) &&
    (!conAsesor ||
      (a.reviewStatus === 'revisado' && !(a.observations ?? []).some((o) => o.blocking && ABIERTAS.includes(o.status))));

  const vistas = avances.map((a) => ({
    ...vistaAvance(a),
    /** Versión del envío formal que usó este avance, o `null` si sigue siendo un borrador. */
    sentVersion: enviados.get(a.id) ?? null,
    /** El estudiante puede enviar formalmente este avance ahora. */
    sendable: avanceEnviable(a),
  }));

  return {
    id: doc.id,
    tipo: doc.tipo,
    estado: doc.estado,
    currentVersion: doc.currentVersion,
    approvedAdvanceId: ultimoEnvio?.advanceId ?? null,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
    avances: vistas,
    latestAdvance: vistas.at(-1) ?? null,
    openObservations: avances
      .flatMap((a) => a.observations ?? [])
      .filter((o) => ABIERTAS.includes(o.status)).length,
    submissions: envios.map(vistaEnvio),
    canSend: vistas.some((v) => v.sendable),
    jury: {
      total: totalJurado,
      votes: votos.length,
      approvals: aprobaciones,
      observed: observaciones,
      /** Se aprueba solo cuando todos los miembros aprueban; basta un voto observado para devolverlo. */
      result:
        totalJurado > 0 && votos.length >= totalJurado
          ? aprobaciones === totalJurado
            ? 'aprobado'
            : 'observado'
          : 'pendiente',
      decisions: votos.map(vistaVoto),
      previousDecisions: votosPrevios.map(vistaVoto),
    },
  };
}
