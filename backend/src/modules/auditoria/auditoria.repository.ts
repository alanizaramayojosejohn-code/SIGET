import { DataSource, EntityManager, In, type FindOptionsWhere } from 'typeorm';
import { AuditLog } from './registro-auditoria.entity.js';

/** Filtros del historial. `entidades` restringe a una lista; `entidad` a una sola. */
export interface FiltroAuditoria {
  tesisId?: string;
  entidad?: string;
  entidades?: readonly string[];
  entidadId?: string;
  actorId?: string;
  accion?: AuditLog['action'];
}

/** Acceso a datos del registro de auditoría. */
export class AuditoriaRepository {
  constructor(
    private readonly db: DataSource,
    private readonly manager: EntityManager = db.manager,
  ) {}

  /** Página del historial (más reciente primero) con el actor de cada cambio. */
  listarPaginado(filtro: FiltroAuditoria, pagina: number, limite: number): Promise<[AuditLog[], number]> {
    const where: FindOptionsWhere<AuditLog> = {};
    if (filtro.tesisId) where.thesisId = filtro.tesisId;
    if (filtro.entidad) where.entity = filtro.entidad;
    else if (filtro.entidades) where.entity = In([...filtro.entidades]);
    if (filtro.entidadId) where.entityId = filtro.entidadId;
    if (filtro.actorId) where.actorId = filtro.actorId;
    if (filtro.accion) where.action = filtro.accion;

    return this.manager.findAndCount(AuditLog, {
      where,
      relations: { actor: true },
      order: { createdAt: 'DESC', id: 'DESC' },
      skip: (pagina - 1) * limite,
      take: limite,
    });
  }
}
