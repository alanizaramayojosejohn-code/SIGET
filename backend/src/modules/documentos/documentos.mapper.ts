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
    detalle: o.detalle,
    tipo: o.tipo,
    pagina: o.pagina,
    anclaje: o.anclaje,
    bloqueante: o.bloqueante,
    estado: o.estado,
    respuesta: o.respuesta,
    respondidaEn: o.respondidaEn,
    resueltaEn: o.resueltaEn,
    creadoEn: o.creadoEn,
    autor: { id: o.autor.id, nombre: o.autor.nombre },
    resolutor: o.resolutor ? { id: o.resolutor.id, nombre: o.resolutor.nombre } : null,
  };
}

export function vistaAvance(a: AvanceDocumento) {
  const observaciones = [...(a.observaciones ?? [])].sort(
    (x, y) => x.creadoEn.getTime() - y.creadoEn.getTime() || x.id.localeCompare(y.id),
  );
  return {
    id: a.id,
    version: a.version,
    nombreOriginal: a.nombreOriginal,
    tipoMime: a.tipoMime,
    tamanoBytes: a.tamanoBytes,
    comentario: a.comentario,
    origen: a.origen,
    tareaId: a.tareaId,
    subidoEn: a.creadoEn,
    estadoRevision: a.estadoRevision,
    revisadoEn: a.revisadoEn,
    observacionesAbiertas: observaciones.filter((o) => ABIERTAS.includes(o.estado)).length,
    observaciones: observaciones.map(vistaObservacion),
  };
}

const vistaVoto = (v: VotoEnvio) => ({
  id: v.id,
  etapa: 'jurado' as const,
  decision: v.decision,
  comentario: v.comentario,
  checklist: v.checklist ?? null,
  creadoEn: v.creadoEn,
  actor: { id: v.actor.id, nombre: v.actor.nombre, rol: v.actor.rol },
});

const vistaEnvio = (e: EnvioFormal) => ({
  id: e.id,
  version: e.version,
  estado: e.estado,
  avanceId: e.avanceId,
  enviadoEn: e.creadoEn,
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
  const enviados = new Map(envios.map((e) => [e.avanceId, e.version]));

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
      (a.estadoRevision === 'revisado' && !(a.observaciones ?? []).some((o) => o.bloqueante && ABIERTAS.includes(o.estado))));

  const vistas = avances.map((a) => ({
    ...vistaAvance(a),
    /** Versión del envío formal que usó este avance, o `null` si sigue siendo un borrador. */
    versionEnviada: enviados.get(a.id) ?? null,
    /** El estudiante puede enviar formalmente este avance ahora. */
    enviable: avanceEnviable(a),
  }));

  return {
    id: doc.id,
    tipo: doc.tipo,
    estado: doc.estado,
    versionActual: doc.versionActual,
    avanceAprobadoId: ultimoEnvio?.avanceId ?? null,
    creadoEn: doc.creadoEn,
    actualizadoEn: doc.actualizadoEn,
    avances: vistas,
    ultimoAvance: vistas.at(-1) ?? null,
    observacionesAbiertas: avances
      .flatMap((a) => a.observaciones ?? [])
      .filter((o) => ABIERTAS.includes(o.estado)).length,
    envios: envios.map(vistaEnvio),
    puedeEnviar: vistas.some((v) => v.enviable),
    jurado: {
      total: totalJurado,
      votos: votos.length,
      aprobaciones,
      observados: observaciones,
      /** Se aprueba solo cuando todos los miembros aprueban; basta un voto observado para devolverlo. */
      resultado:
        totalJurado > 0 && votos.length >= totalJurado
          ? aprobaciones === totalJurado
            ? 'aprobado'
            : 'observado'
          : 'pendiente',
      dictamenes: votos.map(vistaVoto),
      dictamenesPrevios: votosPrevios.map(vistaVoto),
    },
  };
}
