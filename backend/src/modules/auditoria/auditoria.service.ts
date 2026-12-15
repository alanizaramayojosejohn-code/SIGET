import type { Usuario } from '../usuarios/usuario.entity.js';
import type { AuditoriaRepository, FiltroAuditoria } from './auditoria.repository.js';
import type { TesisService } from '../tesis/tesis.service.js';
import type { ConsultaAuditoria, ConsultaHistorialTesis } from './dto/auditoria.dto.js';

/**
 * Entidades que ven quienes no son coordinación. Quedan fuera las evaluaciones y las notas
 * de defensa del jurado, que no deben llegar al estudiante ni a otros docentes.
 */
const ENTIDADES_PUBLICAS = [
  'tesis',
  'tesis_tutores',
  'tareas',
  'avances_documento',
  'observaciones_avance',
  'envios_formales',
  'eventos',
];

/** Historial de cambios: por tesis (con control de acceso) y global (solo coordinación). */
export class AuditoriaService {
  constructor(
    private readonly repo: AuditoriaRepository,
    private readonly tesis: TesisService,
  ) {}

  /** Historial de una tesis (y de lo que cuelga de ella), más reciente primero. */
  async paraTesis(usuario: Usuario, idTesis: string, consulta: ConsultaHistorialTesis) {
    await this.tesis.acceder(usuario, idTesis);

    // Coordinación ve todo; los demás, solo las entidades públicas.
    const filtro: FiltroAuditoria = { tesisId: idTesis };
    if (usuario.rol === 'administrador') {
      if (consulta.entidad) filtro.entidad = consulta.entidad;
    } else if (consulta.entidad && ENTIDADES_PUBLICAS.includes(consulta.entidad)) {
      filtro.entidad = consulta.entidad;
    } else {
      filtro.entidades = ENTIDADES_PUBLICAS;
    }
    return this.paginar(filtro, consulta.pagina, consulta.limite);
  }

  /** Historial global (solo coordinación). */
  listar(consulta: ConsultaAuditoria) {
    const { entidad, entidadId: idEntidad, actorId: idActor, tesisId, accion } = consulta;
    return this.paginar(
      { entidad, entidadId: idEntidad, actorId: idActor, tesisId, accion },
      consulta.pagina,
      consulta.limite,
    );
  }

  private async paginar(filtro: FiltroAuditoria, pagina: number, limite: number) {
    const [filas, total] = await this.repo.listarPaginado(filtro, pagina, limite);
    return {
      elementos: filas.map((r) => ({
        id: r.id,
        en: r.creadoEn,
        entidad: r.entidad,
        entidadId: r.entidadId,
        tesisId: r.tesisId,
        accion: r.accion,
        actor: r.actor ? { id: r.actor.id, nombre: r.actor.nombre, rol: r.actor.rol } : null,
        cambios: r.cambios,
      })),
      total,
      pagina,
      limite,
    };
  }
}
