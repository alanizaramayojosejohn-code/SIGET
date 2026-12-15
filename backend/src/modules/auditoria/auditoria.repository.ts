import { DataSource, EntityManager, In, type FindOptionsWhere } from 'typeorm';
import { RegistroAuditoria } from './registro-auditoria.entity.js';

/** Filtros del historial. `entidades` restringe a una lista; `entidad` a una sola. */
export interface FiltroAuditoria {
  tesisId?: string;
  entidad?: string;
  entidades?: readonly string[];
  entidadId?: string;
  actorId?: string;
  accion?: RegistroAuditoria['accion'];
}

/** Acceso a datos del registro de auditoría. */
export class AuditoriaRepository {
  constructor(
    private readonly db: DataSource,
    private readonly manager: EntityManager = db.manager,
  ) {}

  /** Página del historial (más reciente primero) con el actor de cada cambio. */
  listarPaginado(filtro: FiltroAuditoria, pagina: number, limite: number): Promise<[RegistroAuditoria[], number]> {
    const where: FindOptionsWhere<RegistroAuditoria> = {};
    if (filtro.tesisId) where.tesisId = filtro.tesisId;
    if (filtro.entidad) where.entidad = filtro.entidad;
    else if (filtro.entidades) where.entidad = In([...filtro.entidades]);
    if (filtro.entidadId) where.entidadId = filtro.entidadId;
    if (filtro.actorId) where.actorId = filtro.actorId;
    if (filtro.accion) where.accion = filtro.accion;

    return this.manager.findAndCount(RegistroAuditoria, {
      where,
      relations: { actor: true },
      order: { creadoEn: 'DESC', id: 'DESC' },
      skip: (pagina - 1) * limite,
      take: limite,
    });
  }
}
