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
import { USER_ROLES as ROLES_USUARIO, type UserRole as RolUsuario } from '../rol-usuario.js';

export class ActualizarUsuarioDto {
  /** Solo se puede cambiar mientras la cuenta no se haya vinculado a Firebase (primer ingreso). */
  @IsOptional()
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim().toLowerCase() : value))
  @IsEmail()
  @MaxLength(255)
  email?: string;

  @IsOptional()
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @Length(2, 200)
  name?: string;

  @IsOptional()
  @IsIn(ROLES_USUARIO)
  role?: RolUsuario;

  @IsOptional()
  @IsArray()
  @ArrayUnique()
  @IsIn(ROLES_USUARIO, { each: true })
  extraRoles?: RolUsuario[];

  @IsOptional()
  @Matches(/^\d{4}-\d{5}$/, { message: 'studentCode debe tener el formato AAAA-NNNNN' })
  studentCode?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  area?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  /** `null` o vacío quita la carrera. */
  career?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  /** `null` o vacío quita la mención. */
  mention?: string | null;

  @IsOptional()
  @IsBoolean()
  active?: boolean;
}
