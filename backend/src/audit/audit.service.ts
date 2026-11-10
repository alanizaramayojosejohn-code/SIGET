import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository, type FindOptionsWhere } from 'typeorm';
import { ThesesService } from '../theses/theses.service.js';
import type { User } from '../users/user.entity.js';
import type { AuditQuery, ThesisHistoryQuery } from './dto/audit.dto.js';
import { AuditLog } from './audit-log.entity.js';

/**
 * Entidades que ven quienes no son coordinación. Quedan fuera las evaluaciones y las notas
 * de defensa del jurado, que no deben llegar al estudiante ni a otros docentes.
 */
const PUBLIC_ENTITIES = [
  'theses',
  'thesis_tutors',
  'tasks',
  'submissions',
  'reviews',
  'observations',
  'thesis_reports',
  'events',
];

@Injectable()
export class AuditService {
  constructor(
    @InjectRepository(AuditLog) private readonly log: Repository<AuditLog>,
    private readonly theses: ThesesService,
  ) {}

  /** Historial de una tesis (y de lo que cuelga de ella), más reciente primero. */
  async forThesis(user: User, thesisId: string, query: ThesisHistoryQuery) {
    await this.theses.access(user, thesisId);

    const where: FindOptionsWhere<AuditLog> = { thesisId };
    if (user.role === 'administrador') {
      if (query.entity) where.entity = query.entity;
    } else {
      where.entity = query.entity && PUBLIC_ENTITIES.includes(query.entity) ? query.entity : In(PUBLIC_ENTITIES);
    }
    return this.page(where, query.page, query.limit);
  }

  /** Historial global (solo coordinación). */
  list(query: AuditQuery) {
    const { entity, entityId, actorId, thesisId, action } = query;
    const where: FindOptionsWhere<AuditLog> = {};
    if (entity) where.entity = entity;
    if (entityId) where.entityId = entityId;
    if (actorId) where.actorId = actorId;
    if (thesisId) where.thesisId = thesisId;
    if (action) where.action = action;
    return this.page(where, query.page, query.limit);
  }

  private async page(where: FindOptionsWhere<AuditLog>, page: number, limit: number) {
    const [rows, total] = await this.log.findAndCount({
      where,
      relations: { actor: true },
      order: { createdAt: 'DESC', id: 'DESC' },
      skip: (page - 1) * limit,
      take: limit,
    });
    return {
      items: rows.map((r) => ({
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
