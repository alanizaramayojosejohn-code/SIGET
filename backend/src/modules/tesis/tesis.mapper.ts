import { ROLES_TUTOR, type RolTutor } from './constantes.js';
import type { Tesis } from './tesis.entity.js';

/** Lo que la API expone de una tesis (sin datos internos de la base). */
export function aVista(tesis: Tesis) {
  const orden = (rol: RolTutor) => ROLES_TUTOR.indexOf(rol);
  return {
    id: tesis.id,
    codigo: tesis.codigo,
    titulo: tesis.titulo,
    descripcion: tesis.descripcion,
    observacionTema: tesis.observacionTema,
    linea: tesis.linea,
    modalidad: tesis.modalidad,
    estado: tesis.estado,
    periodo: tesis.periodo,
    creadoEn: tesis.createdAt,
    actualizadoEn: tesis.updatedAt,
    /** Estado de cada etapa documental (perfil, proyecto); vacío mientras el tema no esté aprobado. */
    documentos: (tesis.documentos ?? []).map((d) => ({ tipo: d.tipo, estado: d.estado })),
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
      .sort((a, b) => a.jurado.name.localeCompare(b.jurado.name, 'es'))
      .map((vinculo) => ({
        id: vinculo.jurado.id,
        nombre: vinculo.jurado.name,
        correo: vinculo.jurado.email,
        area: vinculo.jurado.area,
      })),
  };
}
