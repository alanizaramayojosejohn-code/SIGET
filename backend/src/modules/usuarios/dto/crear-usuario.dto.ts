import { Transform } from 'class-transformer';
import { ArrayUnique, IsArray, IsEmail, IsIn, IsOptional, IsString, Length, Matches, MaxLength } from 'class-validator';
import { ROLES_USUARIO as ROLES_USUARIO, type RolUsuario as RolUsuario } from '../rol-usuario.js';

/** Pre-registro de un usuario: la cuenta de Firebase se enlaza sola en su primer ingreso. */
export class CrearUsuarioDto {
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim().toLowerCase() : value))
  @IsEmail()
  @MaxLength(255)
  correo: string;

  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @Length(2, 200)
  nombre: string;

  @IsIn(ROLES_USUARIO)
  rol: RolUsuario;

  /** Roles adicionales al principal (p. ej. `jurado` para un docente). */
  @IsOptional()
  @IsArray()
  @ArrayUnique()
  @IsIn(ROLES_USUARIO, { each: true })
  rolesExtra?: RolUsuario[];

  @IsOptional()
  @Matches(/^\d{4}-\d{5}$/, { message: 'studentCode debe tener el formato AAAA-NNNNN' })
  codigoEstudiante?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  area?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  carrera?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  mencion?: string;
}
