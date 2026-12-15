import { Transform } from 'class-transformer';
import { IsArray, IsIn, IsOptional } from 'class-validator';
import { ROLES_USUARIO as ROLES_USUARIO, type RolUsuario as RolUsuario } from '../rol-usuario.js';

export class ListarUsuariosDto {
  @IsOptional()
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.split(',') : value))
  @IsArray()
  @IsIn(ROLES_USUARIO, { each: true })
  rol?: RolUsuario[];
}
