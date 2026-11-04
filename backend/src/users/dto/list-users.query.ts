import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsArray, IsIn, IsOptional } from 'class-validator';
import { USER_ROLES, type UserRole } from '../user-role.js';

export class ListUsersQuery {
  @ApiPropertyOptional({
    enum: USER_ROLES,
    isArray: true,
    description: 'Filtra por uno o varios roles separados por coma (p. ej. docente,jurado para elegir jurados).',
    example: 'docente,jurado',
  })
  @IsOptional()
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.split(',') : value))
  @IsArray()
  @IsIn(USER_ROLES, { each: true })
  role?: UserRole[];
}
