import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsIn,
  IsISO8601,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  MaxLength,
  Max,
  Min,
} from 'class-validator';
import { ESTADOS_TAREA, type EstadoTarea } from '../constantes.js';

/**
 * Los nombres de campo (`title`, `dueAt`, `thesisIds`…) forman parte del contrato con el
 * frontend y se conservan; los nombres de clases y las variables internas van en español.
 */
export class CrearAsignacionDto {
  @IsString()
  @Length(3, 200)
  titulo: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  descripcion?: string;

  @IsISO8601({ strict: true })
  venceEn: string;

  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(200)
  @ArrayUnique()
  @IsUUID('all', { each: true })
  tesisIds: string[];
}

export class ActualizarAsignacionDto {
  @IsOptional()
  @IsString()
  @Length(3, 200)
  titulo?: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  descripcion?: string;

  @IsOptional()
  @IsISO8601({ strict: true })
  venceEn?: string;

  @IsOptional()
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(200)
  @ArrayUnique()
  @IsUUID('all', { each: true })
  tesisIds?: string[];
}

export class ConsultaPagina {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  pagina = 1;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limite = 20;
}

export class ConsultaTareas extends ConsultaPagina {
  @IsOptional()
  @IsIn(ESTADOS_TAREA)
  estado?: EstadoTarea;

  @IsOptional()
  @IsUUID()
  tesisId?: string;

  @IsOptional()
  @IsUUID()
  creadoPor?: string;
}

export class EnviarTareaDto {
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  comentario?: string;
}
