import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsString, IsUUID, Max, MaxLength, Min } from 'class-validator';
import { AUDIT_ACTIONS, type AuditAction } from '../../../audit/audit-log.entity.js';

export class ConsultaAuditoria {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page = 1;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(200)
  limit = 50;

  /** Tabla de la entidad, p. ej. theses. */
  @IsOptional()
  @IsString()
  @MaxLength(60)
  entity?: string;

  @IsOptional()
  @IsUUID()
  entityId?: string;

  /** Usuario que hizo el cambio. */
  @IsOptional()
  @IsUUID()
  actorId?: string;

  @IsOptional()
  @IsUUID()
  thesisId?: string;

  @IsOptional()
  @IsIn(AUDIT_ACTIONS)
  action?: AuditAction;
}

/** El historial de una tesis admite los mismos filtros, salvo el de tesis (va en la ruta). */
export class ConsultaHistorialTesis {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page = 1;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(200)
  limit = 50;

  /** Tabla de la entidad, p. ej. theses. */
  @IsOptional()
  @IsString()
  @MaxLength(60)
  entity?: string;
}
