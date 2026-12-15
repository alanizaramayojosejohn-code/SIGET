import { IsIn, IsISO8601, IsOptional, IsString, IsUUID, Length, MaxLength } from 'class-validator';
import { TIPOS_EVENTO, type TipoEvento } from '../constantes.js';

export class CrearEventoDto {
  /** reunion: con un estudiante · hito: fecha global del periodo (coordinación). */
  @IsIn(TIPOS_EVENTO)
  tipo: TipoEvento;

  @IsString()
  @Length(3, 200)
  titulo: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  detalle?: string;

  @IsISO8601({ strict: true })
  iniciaEn: string;

  @IsOptional()
  @IsString()
  @Length(1, 200)
  lugar?: string;

  /** Obligatorio en una reunión; no se admite en un hito. */
  @IsOptional()
  @IsUUID()
  tesisId?: string;
}

export class ActualizarEventoDto {
  @IsOptional()
  @IsString()
  @Length(3, 200)
  titulo?: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  detalle?: string;

  @IsOptional()
  @IsISO8601({ strict: true })
  iniciaEn?: string;

  @IsOptional()
  @IsString()
  @Length(1, 200)
  lugar?: string;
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
