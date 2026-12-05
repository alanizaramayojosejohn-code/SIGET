import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsString, IsUUID, Max, MaxLength, Min } from 'class-validator';
import { AUDIT_ACTIONS, type AuditAction } from '../../../audit/audit-log.entity.js';

export class ConsultaAuditoria {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  pagina = 1;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(200)
  limite = 50;

  /** Tabla de la entidad, p. ej. theses. */
  @IsOptional()
  @IsString()
  @MaxLength(60)
  entidad?: string;

  @IsOptional()
  @IsUUID()
  idEntidad?: string;

  /** Usuario que hizo el cambio. */
  @IsOptional()
  @IsUUID()
  idActor?: string;

  @IsOptional()
  @IsUUID()
  tesisId?: string;

  @IsOptional()
  @IsIn(AUDIT_ACTIONS)
  accion?: AuditAction;
}

/** El historial de una tesis admite los mismos filtros, salvo el de tesis (va en la ruta). */
export class ConsultaHistorialTesis {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  pagina = 1;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(200)
  limite = 50;

  /** Tabla de la entidad, p. ej. theses. */
  @IsOptional()
  @IsString()
  @MaxLength(60)
  entidad?: string;
}
