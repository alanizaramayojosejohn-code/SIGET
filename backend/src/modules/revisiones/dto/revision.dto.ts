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
import { REVIEW_DECISIONS, type ReviewDecision } from '../constantes.js';

/**
 * Los nombres de campo (`decision`, `comment`, `observations`…) forman parte del contrato
 * con el frontend y se conservan; las clases y variables internas van en español.
 */
export class RevisionDto {
  @IsIn(REVIEW_DECISIONS)
  decision: ReviewDecision;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  comment?: string;

  @ValidateIf((dto: RevisionDto) => dto.decision === 'observado')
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
