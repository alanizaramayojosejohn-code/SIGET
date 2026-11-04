import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsOptional } from 'class-validator';
import { USER_ROLES, type UserRole } from '../user-role.js';

export class ListUsersQuery {
  @ApiPropertyOptional({ enum: USER_ROLES, description: 'Filtra por rol (p. ej. docente para asignar tutores).' })
  @IsOptional()
  @IsIn(USER_ROLES)
  role?: UserRole;
}
