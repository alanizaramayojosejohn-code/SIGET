import { Transform } from 'class-transformer';
import { IsBoolean, IsISO8601, IsOptional, IsString, Length, Matches } from 'class-validator';

const toBoolean = ({ value }: { value: unknown }) =>
  value === 'true' ? true : value === 'false' ? false : value;
const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim().replace(/\s+/g, ' ') : value);

export class ConsultaLineas {
  @IsOptional()
  @Transform(toBoolean)
  @IsBoolean()
  activo?: boolean;
}

export class CrearLineaDto {
  @Transform(trim)
  @IsString()
  @Length(2, 120)
  nombre: string;
}

export class ActualizarLineaDto {
  @IsOptional()
  @Transform(trim)
  @IsString()
  @Length(2, 120)
  nombre?: string;

  @IsOptional()
  @IsBoolean()
  activo?: boolean;
}

export class CrearPeriodoDto {
  @Matches(/^\d{4}-(I|II)$/, { message: 'codigo debe tener el formato AAAA-I o AAAA-II' })
  codigo: string;

  @IsISO8601({ strict: true })
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'iniciaEn debe ser una fecha AAAA-MM-DD' })
  iniciaEn: string;

  @IsISO8601({ strict: true })
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'terminaEn debe ser una fecha AAAA-MM-DD' })
  terminaEn: string;

  @IsOptional()
  @IsBoolean()
  vigente?: boolean;
}

export class ActualizarPeriodoDto {
  @IsOptional()
  @IsISO8601({ strict: true })
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'iniciaEn debe ser una fecha AAAA-MM-DD' })
  iniciaEn?: string;

  @IsOptional()
  @IsISO8601({ strict: true })
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'terminaEn debe ser una fecha AAAA-MM-DD' })
  terminaEn?: string;

  @IsOptional()
  @IsBoolean()
  vigente?: boolean;
}
