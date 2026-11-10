import { createParamDecorator, SetMetadata, type ExecutionContext } from '@nestjs/common';
import type { User } from '../users/user.entity.js';
import type { UserRole } from '../users/user-role.js';

export const IS_PUBLIC = 'isPublic';
export const ROLES = 'roles';

/** Endpoint sin autenticación (salud, etc.). */
export const Public = () => SetMetadata(IS_PUBLIC, true);

export const ALLOW_PASSWORD_PENDING = 'allowPasswordPending';

/** Endpoint que una cuenta con contraseña provisional sí puede usar (ver su perfil y cambiarla). */
export const AllowPasswordPending = () => SetMetadata(ALLOW_PASSWORD_PENDING, true);

/** Restringe el endpoint a los roles indicados. Sin este decorador basta con estar autenticado. */
export const Roles = (...roles: UserRole[]) => SetMetadata(ROLES, roles);

/** Usuario autenticado de la petición. */
export const CurrentUser = createParamDecorator((_: unknown, ctx: ExecutionContext) => {
  return ctx.switchToHttp().getRequest<{ user: User }>().user;
});
