import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsBoolean, IsISO8601, IsOptional, IsString, Length, Matches } from 'class-validator';

const toBoolean = ({ value }: { value: unknown }) =>
  value === 'true' ? true : value === 'false' ? false : value;
const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim().replace(/\s+/g, ' ') : value);

export class ConsultaLineas {
  @ApiPropertyOptional({ description: 'true = solo activas; false = solo inactivas.' })
  @IsOptional()
  @Transform(toBoolean)
  @IsBoolean()
  activo?: boolean;
}

export class CrearLineaDto {
  @ApiProperty({ example: 'Ciencia de datos' })
  @Transform(trim)
  @IsString()
  @Length(2, 120)
  nombre: string;
}

export class ActualizarLineaDto {
  @ApiPropertyOptional()
  @IsOptional()
  @Transform(trim)
  @IsString()
  @Length(2, 120)
  nombre?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  activo?: boolean;
}

export class CrearPeriodoDto {
  @ApiProperty({ example: '2026-II' })
  @Matches(/^\d{4}-(I|II)$/, { message: 'codigo debe tener el formato AAAA-I o AAAA-II' })
  codigo: string;

  @ApiProperty({ example: '2026-08-01' })
  @IsISO8601({ strict: true })
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'iniciaEn debe ser una fecha AAAA-MM-DD' })
  iniciaEn: string;

  @ApiProperty({ example: '2026-12-20' })
  @IsISO8601({ strict: true })
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'terminaEn debe ser una fecha AAAA-MM-DD' })
  terminaEn: string;

  @ApiPropertyOptional({ description: 'Marcarlo como el periodo vigente.' })
  @IsOptional()
  @IsBoolean()
  vigente?: boolean;
}

export class ActualizarPeriodoDto {
  @ApiPropertyOptional({ example: '2026-08-01' })
  @IsOptional()
  @IsISO8601({ strict: true })
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'iniciaEn debe ser una fecha AAAA-MM-DD' })
  iniciaEn?: string;

  @ApiPropertyOptional({ example: '2026-12-20' })
  @IsOptional()
  @IsISO8601({ strict: true })
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'terminaEn debe ser una fecha AAAA-MM-DD' })
  terminaEn?: string;

  @ApiPropertyOptional({ description: 'true lo vuelve el vigente (y quita la marca al anterior).' })
  @IsOptional()
  @IsBoolean()
  vigente?: boolean;
}
