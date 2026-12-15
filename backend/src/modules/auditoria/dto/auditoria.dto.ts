import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsString, IsUUID, Max, MaxLength, Min } from 'class-validator';
import { ACCIONES_AUDITORIA, type AccionAuditoria } from '../registro-auditoria.entity.js';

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
  entidadId?: string;

  /** Usuario que hizo el cambio. */
  @IsOptional()
  @IsUUID()
  actorId?: string;

  @IsOptional()
  @IsUUID()
  tesisId?: string;

  @IsOptional()
  @IsIn(ACCIONES_AUDITORIA)
  accion?: AccionAuditoria;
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
