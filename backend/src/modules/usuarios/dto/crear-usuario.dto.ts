import { Transform } from 'class-transformer';
import { IsEmail, IsIn, IsOptional, IsString, Length, Matches, MaxLength } from 'class-validator';
import { USER_ROLES as ROLES_USUARIO, type UserRole as RolUsuario } from '../../../users/user-role.js';

/** Pre-registro de un usuario: la cuenta de Firebase se enlaza sola en su primer ingreso. */
export class CrearUsuarioDto {
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim().toLowerCase() : value))
  @IsEmail()
  @MaxLength(255)
  email: string;

  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @Length(2, 200)
  name: string;

  @IsIn(ROLES_USUARIO)
  role: RolUsuario;

  @IsOptional()
  @Matches(/^\d{4}-\d{5}$/, { message: 'studentCode debe tener el formato AAAA-NNNNN' })
  studentCode?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  area?: string;
}
