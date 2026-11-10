import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsBoolean, IsISO8601, IsOptional, IsString, Length, Matches } from 'class-validator';

const toBoolean = ({ value }: { value: unknown }) =>
  value === 'true' ? true : value === 'false' ? false : value;
const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim().replace(/\s+/g, ' ') : value);

export class ListLinesQuery {
  @ApiPropertyOptional({ description: 'true = solo activas; false = solo inactivas.' })
  @IsOptional()
  @Transform(toBoolean)
  @IsBoolean()
  active?: boolean;
}

export class CreateLineDto {
  @ApiProperty({ example: 'Ciencia de datos' })
  @Transform(trim)
  @IsString()
  @Length(2, 120)
  name: string;
}

export class UpdateLineDto {
  @ApiPropertyOptional()
  @IsOptional()
  @Transform(trim)
  @IsString()
  @Length(2, 120)
  name?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  active?: boolean;
}

export class CreatePeriodDto {
  @ApiProperty({ example: '2026-II' })
  @Matches(/^\d{4}-(I|II)$/, { message: 'code debe tener el formato AAAA-I o AAAA-II' })
  code: string;

  @ApiProperty({ example: '2026-08-01' })
  @IsISO8601({ strict: true })
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'startsOn debe ser una fecha AAAA-MM-DD' })
  startsOn: string;

  @ApiProperty({ example: '2026-12-20' })
  @IsISO8601({ strict: true })
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'endsOn debe ser una fecha AAAA-MM-DD' })
  endsOn: string;

  @ApiPropertyOptional({ description: 'Marcarlo como el periodo vigente.' })
  @IsOptional()
  @IsBoolean()
  current?: boolean;
}

export class UpdatePeriodDto {
  @ApiPropertyOptional({ example: '2026-08-01' })
  @IsOptional()
  @IsISO8601({ strict: true })
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'startsOn debe ser una fecha AAAA-MM-DD' })
  startsOn?: string;

  @ApiPropertyOptional({ example: '2026-12-20' })
  @IsOptional()
  @IsISO8601({ strict: true })
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'endsOn debe ser una fecha AAAA-MM-DD' })
  endsOn?: string;

  @ApiPropertyOptional({ description: 'true lo vuelve el vigente (y quita la marca al anterior).' })
  @IsOptional()
  @IsBoolean()
  current?: boolean;
}
