import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  IsBoolean,
  IsIn,
  IsInt,
  IsISO8601,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { DEFENSE_MODES, DEFENSE_STATUSES, type DefenseMode, type DefenseStatus } from '../defense.constants.js';

const toBoolean = ({ value }: { value: unknown }) =>
  value === 'true' ? true : value === 'false' ? false : value;

export class CreateDefenseDto {
  @ApiProperty({ format: 'uuid', description: 'Tesis en estado «sustentacion» con jurado completo.' })
  @IsUUID()
  thesisId: string;

  @ApiProperty({ example: '2026-11-20T10:00:00-05:00', description: 'Debe ser una fecha futura.' })
  @IsISO8601({ strict: true })
  startsAt: string;

  @ApiProperty({ enum: DEFENSE_MODES })
  @IsIn(DEFENSE_MODES)
  mode: DefenseMode;

  @ApiProperty({ example: 'Auditorio A — Pabellón de Sistemas' })
  @IsString()
  @Length(2, 200)
  place: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(500)
  note?: string;
}

export class UpdateDefenseDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsISO8601({ strict: true })
  startsAt?: string;

  @ApiPropertyOptional({ enum: DEFENSE_MODES })
  @IsOptional()
  @IsIn(DEFENSE_MODES)
  mode?: DefenseMode;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @Length(2, 200)
  place?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(500)
  note?: string;
}

export class ListDefensesQuery {
  @ApiPropertyOptional({ default: 1, minimum: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page = 1;

  @ApiPropertyOptional({ default: 20, minimum: 1, maximum: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit = 20;

  @ApiPropertyOptional({ format: 'uuid', description: 'Solo las sustentaciones de esta tesis.' })
  @IsOptional()
  @IsUUID()
  thesisId?: string;

  @ApiPropertyOptional({ enum: DEFENSE_STATUSES })
  @IsOptional()
  @IsIn(DEFENSE_STATUSES)
  status?: DefenseStatus;

  @ApiPropertyOptional({ description: 'false = actas aún abiertas (usar con status=realizada); true = actas cerradas.' })
  @IsOptional()
  @Transform(toBoolean)
  @IsBoolean()
  closed?: boolean;

  @ApiPropertyOptional({ description: 'Desde esta fecha (ISO 8601).' })
  @IsOptional()
  @IsISO8601({ strict: true })
  from?: string;

  @ApiPropertyOptional({ description: 'Hasta esta fecha (ISO 8601).' })
  @IsOptional()
  @IsISO8601({ strict: true })
  to?: string;
}


export class ScoreDto {
  @ApiProperty({ example: 16, minimum: 0, maximum: 20, description: 'Nota de 0 a 20, en pasos de 0,5.' })
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(0)
  @Max(20)
  score: number;
}
