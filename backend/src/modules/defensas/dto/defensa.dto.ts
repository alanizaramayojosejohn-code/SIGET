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
import {
  ESTADOS_DEFENSA,
  MODALIDADES_DEFENSA,
  type EstadoDefensa,
  type ModalidadDefensa,
} from '../constantes.js';

const aBooleano = ({ value }: { value: unknown }) =>
  value === 'true' ? true : value === 'false' ? false : value;

export class CrearDefensaDto {
  @IsUUID()
  thesisId: string;

  @IsISO8601({ strict: true })
  startsAt: string;

  @IsIn(MODALIDADES_DEFENSA)
  mode: ModalidadDefensa;

  @IsString()
  @Length(2, 200)
  place: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  note?: string;
}

export class ActualizarDefensaDto {
  @IsOptional()
  @IsISO8601({ strict: true })
  startsAt?: string;

  @IsOptional()
  @IsIn(MODALIDADES_DEFENSA)
  mode?: ModalidadDefensa;

  @IsOptional()
  @IsString()
  @Length(2, 200)
  place?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  note?: string;
}

export class ListarDefensasDto {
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
  @IsUUID()
  thesisId?: string;

  @IsOptional()
  @IsIn(ESTADOS_DEFENSA)
  status?: EstadoDefensa;

  @IsOptional()
  @Transform(aBooleano)
  @IsBoolean()
  closed?: boolean;

  @IsOptional()
  @IsISO8601({ strict: true })
  from?: string;

  @IsOptional()
  @IsISO8601({ strict: true })
  to?: string;
}

export class NotaDefensaDto {
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(0)
  @Max(20)
  score: number;
}
