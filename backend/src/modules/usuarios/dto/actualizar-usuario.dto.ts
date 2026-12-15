import { Transform } from 'class-transformer';
import {
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsEmail,
  IsIn,
  IsOptional,
  IsString,
  Length,
  Matches,
  MaxLength,
} from 'class-validator';
import { ROLES_USUARIO as ROLES_USUARIO, type RolUsuario as RolUsuario } from '../rol-usuario.js';

export class ActualizarUsuarioDto {
  /** Solo se puede cambiar mientras la cuenta no se haya vinculado a Firebase (primer ingreso). */
  @IsOptional()
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim().toLowerCase() : value))
  @IsEmail()
  @MaxLength(255)
  correo?: string;

  @IsOptional()
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @Length(2, 200)
  nombre?: string;

  @IsOptional()
  @IsIn(ROLES_USUARIO)
  rol?: RolUsuario;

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
  /** `null` o vacío quita la carrera. */
  carrera?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  /** `null` o vacío quita la mención. */
  mencion?: string | null;

  @IsOptional()
  @IsBoolean()
  activo?: boolean;
}
