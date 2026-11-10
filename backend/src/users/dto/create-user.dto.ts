import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsEmail, IsIn, IsOptional, IsString, Length, Matches, MaxLength } from 'class-validator';
import { USER_ROLES, type UserRole } from '../user-role.js';

/** Pre-registro de un usuario: la cuenta de Firebase se enlaza sola en su primer ingreso. */
export class CreateUserDto {
  @ApiProperty({ example: 'diego.mamani@sistemas.edu.bo', description: 'Correo institucional.' })
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim().toLowerCase() : value))
  @IsEmail()
  @MaxLength(255)
  email: string;

  @ApiProperty({ example: 'Diego Mamani Peralta' })
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @Length(2, 200)
  name: string;

  @ApiProperty({ enum: USER_ROLES })
  @IsIn(USER_ROLES)
  role: UserRole;

  @ApiPropertyOptional({ description: 'Código universitario (ej. 2019-45088).', example: '2019-45088' })
  @IsOptional()
  @Matches(/^\d{4}-\d{5}$/, { message: 'studentCode debe tener el formato AAAA-NNNNN' })
  studentCode?: string;

  @ApiPropertyOptional({ description: 'Área o especialidad del docente.' })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  area?: string;
}
