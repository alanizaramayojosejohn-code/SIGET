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
  NOTA_MAXIMA,
  type EstadoDefensa,
  type ModalidadDefensa,
} from '../constantes.js';

const aBooleano = ({ value }: { value: unknown }) =>
  value === 'true' ? true : value === 'false' ? false : value;

export class CrearDefensaDto {
  @IsUUID()
  tesisId: string;

  @IsISO8601({ strict: true })
  iniciaEn: string;

  @IsIn(MODALIDADES_DEFENSA)
  modalidad: ModalidadDefensa;

  @IsString()
  @Length(2, 200)
  lugar: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  anotacion?: string;
}

export class ActualizarDefensaDto {
  @IsOptional()
  @IsISO8601({ strict: true })
  iniciaEn?: string;

  @IsOptional()
  @IsIn(MODALIDADES_DEFENSA)
  modalidad?: ModalidadDefensa;

  @IsOptional()
  @IsString()
  @Length(2, 200)
  lugar?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  anotacion?: string;
}

export class ListarDefensasDto {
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

  @IsOptional()
  @IsUUID()
  tesisId?: string;

  /** Filtra las defensas en las que participa un miembro del jurado concreto. */
  @IsOptional()
  @IsUUID()
  juradoId?: string;

  @IsOptional()
  @IsIn(ESTADOS_DEFENSA)
  estado?: EstadoDefensa;

  @IsOptional()
  @Transform(aBooleano)
  @IsBoolean()
  cerrada?: boolean;

  @IsOptional()
  @IsISO8601({ strict: true })
  desde?: string;

  @IsOptional()
  @IsISO8601({ strict: true })
  hasta?: string;
}

export class NotaDefensaDto {
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(0)
  @Max(NOTA_MAXIMA)
  nota: number;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  observaciones?: string;
}
