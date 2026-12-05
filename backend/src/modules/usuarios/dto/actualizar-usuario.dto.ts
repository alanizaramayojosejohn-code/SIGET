import { Transform } from 'class-transformer';
import { IsBoolean, IsIn, IsOptional, IsString, Length, Matches, MaxLength } from 'class-validator';
import { USER_ROLES as ROLES_USUARIO, type UserRole as RolUsuario } from '../../../users/user-role.js';

export class ActualizarUsuarioDto {
  @IsOptional()
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @Length(2, 200)
  name?: string;

  @IsOptional()
  @IsIn(ROLES_USUARIO)
  role?: RolUsuario;

  @IsOptional()
  @Matches(/^\d{4}-\d{5}$/, { message: 'studentCode debe tener el formato AAAA-NNNNN' })
  studentCode?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  area?: string;

  @IsOptional()
  @IsBoolean()
  active?: boolean;
}
