import type { User } from '../usuarios/usuario.entity.js';
import type { Defense } from './defensa.entity.js';

/**
 * Vista de una defensa. Necesita la tesis con estudiante, tutores y tribunal, y quien calificó.
 * El tribunal no tiene cargos. La calificación final (0–100) y el resultado los ve cualquiera con
 * acceso, una vez cerrada el acta; las observaciones, solo coordinación, tribunal y tutores.
 */
export function vistaDefensa(defensa: Defense, usuario: User) {
  const esAdmin = usuario.role === 'administrador';
  const esJurado = defensa.thesis.jurado.some((vinculo) => vinculo.juradoId === usuario.id);
  const esTutor = defensa.thesis.tutores.some((vinculo) => vinculo.tutorId === usuario.id);
  const cerrada = defensa.closedAt !== null;

  const jurado = [...defensa.thesis.jurado]
    .sort((a, b) => a.jurado.name.localeCompare(b.jurado.name, 'es'))
    .map((vinculo) => ({ id: vinculo.jurado.id, name: vinculo.jurado.name }));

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
      gradedBy: cerrada && defensa.grader ? { id: defensa.grader.id, name: defensa.grader.name } : null,
      ...(cerrada && (esAdmin || esJurado || esTutor) ? { observations: defensa.finalObservations } : {}),
    },
  };
}
