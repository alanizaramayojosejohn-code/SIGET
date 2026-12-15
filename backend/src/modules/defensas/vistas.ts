import type { Usuario } from '../usuarios/usuario.entity.js';
import type { Defensa } from './defensa.entity.js';

/**
 * Vista de una defensa. Necesita la tesis con estudiante, tutores y tribunal, y quien calificó.
 * El tribunal no tiene cargos. La calificación final (0–100) y el resultado los ve cualquiera con
 * acceso, una vez cerrada el acta; las observaciones, solo coordinación, tribunal y tutores.
 */
export function vistaDefensa(defensa: Defensa, usuario: Usuario) {
  const esAdmin = usuario.rol === 'administrador';
  const esJurado = defensa.tesis.jurado.some((vinculo) => vinculo.juradoId === usuario.id);
  const esTutor = defensa.tesis.tutores.some((vinculo) => vinculo.tutorId === usuario.id);
  const cerrada = defensa.cerradaEn !== null;

  const jurado = [...defensa.tesis.jurado]
    .sort((a, b) => a.jurado.nombre.localeCompare(b.jurado.nombre, 'es'))
    .map((vinculo) => ({ id: vinculo.jurado.id, nombre: vinculo.jurado.nombre }));

  return {
    id: defensa.id,
    iniciaEn: defensa.iniciaEn,
    modalidad: defensa.modalidad,
    lugar: defensa.lugar,
    anotacion: defensa.anotacion,
    estado: defensa.estado,
    cantidadReprogramaciones: defensa.cantidadReprogramaciones,
    realizadaEn: defensa.realizadaEn,
    tesis: {
      id: defensa.tesis.id,
      codigo: defensa.tesis.codigo,
      titulo: defensa.tesis.titulo,
      estado: defensa.tesis.estado,
    },
    estudiante: { id: defensa.tesis.estudiante.id, nombre: defensa.tesis.estudiante.nombre },
    jurado,
    acta: {
      cerrada,
      cerradaEn: defensa.cerradaEn,
      notaFinal: cerrada ? defensa.notaFinal : null,
      resultado: cerrada ? defensa.resultado : null,
      calificadaPor: cerrada && defensa.calificador ? { id: defensa.calificador.id, nombre: defensa.calificador.nombre } : null,
      ...(cerrada && (esAdmin || esJurado || esTutor) ? { observaciones: defensa.observacionesFinales } : {}),
    },
  };
}
