import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsBoolean, IsIn, IsOptional, IsString, Length, Matches, MaxLength } from 'class-validator';
import { USER_ROLES, type UserRole } from '../user-role.js';

export class UpdateUserDto {
  @ApiPropertyOptional({ description: 'Nombre completo.' })
  @IsOptional()
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @Length(2, 200)
  name?: string;

  @ApiPropertyOptional({ enum: USER_ROLES })
  @IsOptional()
  @IsIn(USER_ROLES)
  role?: UserRole;

  @ApiPropertyOptional({ description: 'Código universitario (ej. 2019-45088).', example: '2019-45088' })
  @IsOptional()
  @Matches(/^\d{4}-\d{5}$/, { message: 'studentCode debe tener el formato AAAA-NNNNN' })
  studentCode?: string;

  @ApiPropertyOptional({ description: 'Área o especialidad del docente.' })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  area?: string;

  @ApiPropertyOptional({ description: 'Desactiva o reactiva el acceso del usuario.' })
  @IsOptional()
  @IsBoolean()
  active?: boolean;
}
