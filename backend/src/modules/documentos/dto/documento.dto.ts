import { Transform, Type } from 'class-transformer';
import {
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
} from 'class-validator';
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

export class DictamenTutorDto {
  @IsIn(['aprobado', 'observado'] satisfies DecisionDictamen[])
  decision: Extract<DecisionDictamen, 'aprobado' | 'observado'>;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  comment?: string;
}

export class DictamenJuradoDto {
  @IsIn(['aprobado', 'rechazado'] satisfies DecisionDictamen[])
  decision: Extract<DecisionDictamen, 'aprobado' | 'rechazado'>;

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
