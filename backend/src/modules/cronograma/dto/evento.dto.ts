import { IsIn, IsISO8601, IsOptional, IsString, IsUUID, Length, MaxLength } from 'class-validator';
import { EVENT_KINDS, type EventKind } from '../../../schedule/event.constants.js';

export class CrearEventoDto {
  /** reunion: con un estudiante · hito: fecha global del periodo (coordinación). */
  @IsIn(EVENT_KINDS)
  kind: EventKind;

  @IsString()
  @Length(3, 200)
  title: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  detail?: string;

  @IsISO8601({ strict: true })
  startsAt: string;

  @IsOptional()
  @IsString()
  @Length(1, 200)
  location?: string;

  /** Obligatorio en una reunión; no se admite en un hito. */
  @IsOptional()
  @IsUUID()
  thesisId?: string;
}

export class ActualizarEventoDto {
  @IsOptional()
  @IsString()
  @Length(3, 200)
  title?: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  detail?: string;

  @IsOptional()
  @IsISO8601({ strict: true })
  startsAt?: string;

  @IsOptional()
  @IsString()
  @Length(1, 200)
  location?: string;
}

export class ConsultaCronograma {
  /** Inicio del rango (ISO 8601). Por defecto, ahora. */
  @IsOptional()
  @IsISO8601({ strict: true })
  desde?: string;

  /** Fin del rango (ISO 8601). Por defecto, 60 días después de `desde`. */
  @IsOptional()
  @IsISO8601({ strict: true })
  hasta?: string;
}
