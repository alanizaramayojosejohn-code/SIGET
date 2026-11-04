import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsISO8601, IsOptional, IsString, IsUUID, Length, MaxLength } from 'class-validator';
import { EVENT_KINDS, type EventKind } from '../event.constants.js';

export class CreateEventDto {
  @ApiProperty({ enum: EVENT_KINDS, description: 'reunion: con un estudiante · hito: fecha global del periodo (coordinación).' })
  @IsIn(EVENT_KINDS)
  kind: EventKind;

  @ApiProperty({ example: 'Reunión de seguimiento' })
  @IsString()
  @Length(3, 200)
  title: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  detail?: string;

  @ApiProperty({ example: '2026-11-10T10:00:00-05:00' })
  @IsISO8601({ strict: true })
  startsAt: string;

  @ApiPropertyOptional({ example: 'Oficina de asesoría' })
  @IsOptional()
  @IsString()
  @Length(1, 200)
  location?: string;

  @ApiPropertyOptional({ format: 'uuid', description: 'Obligatorio en una reunión; no se admite en un hito.' })
  @IsOptional()
  @IsUUID()
  thesisId?: string;
}

export class UpdateEventDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @Length(3, 200)
  title?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  detail?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsISO8601({ strict: true })
  startsAt?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @Length(1, 200)
  location?: string;
}

export class ScheduleQuery {
  @ApiPropertyOptional({ description: 'Inicio del rango (ISO 8601). Por defecto, ahora.' })
  @IsOptional()
  @IsISO8601({ strict: true })
  from?: string;

  @ApiPropertyOptional({ description: 'Fin del rango (ISO 8601). Por defecto, 60 días después de `from`.' })
  @IsOptional()
  @IsISO8601({ strict: true })
  to?: string;
}
