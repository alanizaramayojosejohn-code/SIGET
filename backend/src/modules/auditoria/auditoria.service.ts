import type { User } from '../usuarios/usuario.entity.js';
import type { AuditoriaRepository, FiltroAuditoria } from './auditoria.repository.js';
import type { TesisService } from '../tesis/tesis.service.js';
import type { ConsultaAuditoria, ConsultaHistorialTesis } from './dto/auditoria.dto.js';

/**
 * Entidades que ven quienes no son coordinación. Quedan fuera las evaluaciones y las notas
 * de defensa del jurado, que no deben llegar al estudiante ni a otros docentes.
 */
const ENTIDADES_PUBLICAS = [
  'theses',
  'thesis_tutors',
  'tasks',
  'submissions',
  'reviews',
  'observations',
  'thesis_reports',
  'events',
];

/** Historial de cambios: por tesis (con control de acceso) y global (solo coordinación). */
export class AuditoriaService {
  constructor(
    private readonly repo: AuditoriaRepository,
    private readonly tesis: TesisService,
  ) {}

  /** Historial de una tesis (y de lo que cuelga de ella), más reciente primero. */
  async paraTesis(usuario: User, idTesis: string, consulta: ConsultaHistorialTesis) {
    await this.tesis.acceder(usuario, idTesis);

    // Coordinación ve todo; los demás, solo las entidades públicas.
    const filtro: FiltroAuditoria = { tesisId: idTesis };
    if (usuario.role === 'administrador') {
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
    const { entidad, idEntidad, idActor, tesisId, accion } = consulta;
    return this.paginar(
      { entidad, entidadId: idEntidad, actorId: idActor, tesisId, accion },
      consulta.pagina,
      consulta.limite,
    );
  }

  private async paginar(filtro: FiltroAuditoria, page: number, limit: number) {
    const [filas, total] = await this.repo.listarPaginado(filtro, page, limit);
    return {
      items: filas.map((r) => ({
        id: r.id,
        at: r.createdAt,
        entity: r.entity,
        entityId: r.entityId,
        thesisId: r.thesisId,
        action: r.action,
        actor: r.actor ? { id: r.actor.id, name: r.actor.name, role: r.actor.role } : null,
        changes: r.changes,
      })),
      total,
      page,
      limit,
    };
  }
}
