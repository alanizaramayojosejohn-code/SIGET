import { ROLES_JURADO, ROLES_TUTOR, type RolTutor } from './constantes.js';
import type { Tesis } from './tesis.entity.js';

/** Lo que la API expone de una tesis (sin datos internos de la base). */
export function aVista(tesis: Tesis) {
  const orden = (rol: RolTutor) => ROLES_TUTOR.indexOf(rol);
  const ultimo = [...tesis.informes].sort((a, b) => b.version - a.version)[0];
  return {
    id: tesis.id,
    codigo: tesis.codigo,
    titulo: tesis.titulo,
    linea: tesis.linea,
    modalidad: tesis.modalidad,
    estado: tesis.estado,
    periodo: tesis.periodo,
    creadoEn: tesis.createdAt,
    actualizadoEn: tesis.updatedAt,
    /** Última versión del informe final, o `null` si el estudiante aún no sube ninguna. */
    informe: ultimo
      ? { id: ultimo.id, version: ultimo.version, nombreOriginal: ultimo.originalName, enviadoEn: ultimo.createdAt }
      : null,
    estudiante: {
      id: tesis.estudiante.id,
      nombre: tesis.estudiante.name,
      correo: tesis.estudiante.email,
      codigoEstudiante: tesis.estudiante.studentCode,
    },
    tutores: [...tesis.tutores]
      .sort((a, b) => orden(a.rol) - orden(b.rol))
      .map((vinculo) => ({
        id: vinculo.tutor.id,
        nombre: vinculo.tutor.name,
        correo: vinculo.tutor.email,
        area: vinculo.tutor.area,
        rol: vinculo.rol,
      })),
    jurado: [...tesis.jurado]
      .sort((a, b) => ROLES_JURADO.indexOf(a.rol) - ROLES_JURADO.indexOf(b.rol))
      .map((vinculo) => ({
        id: vinculo.jurado.id,
        nombre: vinculo.jurado.name,
        correo: vinculo.jurado.email,
        area: vinculo.jurado.area,
        rol: vinculo.rol,
      })),
  };
}
