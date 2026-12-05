import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Max,
  MaxLength,
  Min,
  ValidateIf,
} from 'class-validator';
import { DECISIONES_REVISION, type DecisionRevision } from '../constantes.js';

export class RevisionDto {
  @IsIn(DECISIONES_REVISION)
  decision: DecisionRevision;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  comment?: string;

  @ValidateIf((datos: RevisionDto) => datos.decision === 'observado')
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(20)
  @IsString({ each: true })
  @Length(3, 1000, { each: true })
  observations?: string[];
}

const aBooleano = ({ value }: { value: unknown }) =>
  value === 'true' ? true : value === 'false' ? false : value;

export class ListarObservacionesDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page = 1;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit = 20;

  @IsOptional()
  @Transform(aBooleano)
  @IsBoolean()
  resolved?: boolean;

  @IsOptional()
  @IsUUID()
  thesisId?: string;

  @IsOptional()
  @IsUUID()
  taskId?: string;

  @IsOptional()
  @IsUUID()
  createdBy?: string;
}
