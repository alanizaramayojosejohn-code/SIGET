import { Transform } from 'class-transformer';
import { IsArray, IsIn, IsOptional } from 'class-validator';
import { USER_ROLES as ROLES_USUARIO, type UserRole as RolUsuario } from '../../../users/user-role.js';

export class ListarUsuariosDto {
  @IsOptional()
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.split(',') : value))
  @IsArray()
  @IsIn(ROLES_USUARIO, { each: true })
  role?: RolUsuario[];
}
