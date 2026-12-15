import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { VALORES_CHECKLIST, type ValorChecklist } from '../checklist-perfil.js';
import {
  ESTADOS_OBSERVACION,
  type DecisionDictamen,
  type EstadoObservacion,
} from '../constantes.js';

/** Cuerpo de la subida de un avance (multipart: `file` + estos campos). */
export class SubirAvanceDto {
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  comment?: string;

  /** Entrega programada a la que responde el avance, si la hay. */
  @IsOptional()
  @IsUUID()
  taskId?: string;
}

export class CrearObservacionAvanceDto {
  @IsString()
  @Length(3, 1000)
  detail: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  quote?: string;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  @Max(1)
  x?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  @Max(1)
  y?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  @Max(1)
  width?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  @Max(1)
  height?: number;

  @IsOptional()
  @Transform(({ value }) => (value === 'true' ? true : value === 'false' ? false : value))
  @IsBoolean()
  blocking?: boolean;
}

export const ACCIONES_OBSERVACION = ['responder', 'atender', 'resolver', 'descartar'] as const;
export type AccionObservacion = (typeof ACCIONES_OBSERVACION)[number];

export class ActualizarObservacionAvanceDto {
  @IsIn(ACCIONES_OBSERVACION)
  accion: AccionObservacion;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  comment?: string;
}

/** El estudiante envía formalmente uno de sus avances (perfil o proyecto) a los tribunales. */
export class EnviarEtapaDto {
  @IsUUID()
  advanceId: string;
}

/** Valoración de un componente del perfil en el formulario de evaluación. */
export class ItemChecklistDto {
  @IsString()
  @MaxLength(60)
  item: string;

  @IsIn(VALORES_CHECKLIST)
  valor: ValorChecklist;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  sugerencia?: string;
}

export class DictamenJuradoDto {
  @IsIn(['aprobado', 'observado'] satisfies DecisionDictamen[])
  decision: DecisionDictamen;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  comment?: string;

  /** Formulario de evaluación; obligatorio al votar el perfil. */
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(60)
  @ValidateNested({ each: true })
  @Type(() => ItemChecklistDto)
  checklist?: ItemChecklistDto[];
}

/** Cierre de la revisión del tutor sobre un avance. */
export class RevisarAvanceDto {
  @IsIn(['revisado', 'observado'])
  decision: 'revisado' | 'observado';

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  comment?: string;
}

export class ConsultaObservacionesAvance {
  @IsOptional()
  @IsIn(ESTADOS_OBSERVACION)
  estado?: EstadoObservacion;
}
