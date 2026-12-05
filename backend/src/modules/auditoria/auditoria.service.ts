import { In, Repository, type FindOptionsWhere } from 'typeorm';
import type { User } from '../../users/user.entity.js';
import { AuditLog } from '../../audit/audit-log.entity.js';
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
    private readonly registro: Repository<AuditLog>,
    private readonly tesis: TesisService,
  ) {}

  /** Historial de una tesis (y de lo que cuelga de ella), más reciente primero. */
  async paraTesis(usuario: User, idTesis: string, consulta: ConsultaHistorialTesis) {
    await this.tesis.acceder(usuario, idTesis);

    const where: FindOptionsWhere<AuditLog> = { thesisId: idTesis };
    if (usuario.role === 'administrador') {
      if (consulta.entity) where.entity = consulta.entity;
    } else {
      where.entity =
        consulta.entity && ENTIDADES_PUBLICAS.includes(consulta.entity)
          ? consulta.entity
          : In(ENTIDADES_PUBLICAS);
    }
    return this.paginar(where, consulta.page, consulta.limit);
  }

  /** Historial global (solo coordinación). */
  listar(consulta: ConsultaAuditoria) {
    const { entity, entityId, actorId, thesisId, action } = consulta;
    const where: FindOptionsWhere<AuditLog> = {};
    if (entity) where.entity = entity;
    if (entityId) where.entityId = entityId;
    if (actorId) where.actorId = actorId;
    if (thesisId) where.thesisId = thesisId;
    if (action) where.action = action;
    return this.paginar(where, consulta.page, consulta.limit);
  }

  private async paginar(where: FindOptionsWhere<AuditLog>, page: number, limit: number) {
    const [filas, total] = await this.registro.findAndCount({
      where,
      relations: { actor: true },
      order: { createdAt: 'DESC', id: 'DESC' },
      skip: (page - 1) * limit,
      take: limit,
    });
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
