import { ROLES_JURADO } from '../tesis/constantes.js';
import type { User } from '../usuarios/usuario.entity.js';
import type { Defense } from './defensa.entity.js';

/**
 * Vista de una defensa. Necesita la tesis con estudiante, tutores y jurado, y las notas del acta.
 * Visibilidad del acta: el administrador y el jurado ven las notas de cada miembro desde el principio;
 * los tutores, solo con el acta cerrada; el estudiante nunca ve notas individuales. La nota final y el
 * resultado los ve cualquiera con acceso, una vez cerrada.
 */
export function vistaDefensa(defensa: Defense, usuario: User) {
  const esAdmin = usuario.role === 'administrador';
  const esJurado = defensa.thesis.jurado.some((vinculo) => vinculo.juradoId === usuario.id);
  const esTutor = defensa.thesis.tutores.some((vinculo) => vinculo.tutorId === usuario.id);
  const cerrada = defensa.closedAt !== null;

  const jurado = [...defensa.thesis.jurado]
    .sort((a, b) => ROLES_JURADO.indexOf(a.rol) - ROLES_JURADO.indexOf(b.rol))
    .map((vinculo) => ({ id: vinculo.jurado.id, name: vinculo.jurado.name, role: vinculo.rol }));
  const notaDe = new Map(defensa.scores.map((nota) => [nota.jurorId, nota.score]));
  const observacionDe = new Map(defensa.scores.map((nota) => [nota.jurorId, nota.observations]));

  return {
    id: defensa.id,
    startsAt: defensa.startsAt,
    mode: defensa.mode,
    place: defensa.place,
    note: defensa.note,
    status: defensa.status,
    rescheduleCount: defensa.rescheduleCount,
    heldAt: defensa.heldAt,
    thesis: {
      id: defensa.thesis.id,
      code: defensa.thesis.codigo,
      title: defensa.thesis.titulo,
      status: defensa.thesis.estado,
    },
    student: { id: defensa.thesis.estudiante.id, name: defensa.thesis.estudiante.name },
    jury: jurado,
    acta: {
      closed: cerrada,
      closedAt: defensa.closedAt,
      finalScore: cerrada ? defensa.finalScore : null,
      result: cerrada ? defensa.result : null,
      ...(esAdmin || esJurado ? { complete: jurado.every((miembro) => notaDe.has(miembro.id)) } : {}),
      ...(esAdmin || esJurado || (esTutor && cerrada)
        ? {
            scores: jurado.map((miembro) => ({
              jurorId: miembro.id,
              name: miembro.name,
              role: miembro.role,
              score: notaDe.get(miembro.id) ?? null,
              observations: observacionDe.get(miembro.id) ?? '',
            })),
          }
        : {}),
      ...(esJurado
        ? {
            myScore: notaDe.get(usuario.id) ?? null,
            myObservations: observacionDe.get(usuario.id) ?? '',
          }
        : {}),
    },
  };
}
