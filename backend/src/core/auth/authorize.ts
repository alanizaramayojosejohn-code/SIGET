import type { RequestHandler } from 'express';
import type { UserRole } from '../../modules/usuarios/rol-usuario.js';
import { ForbiddenError } from '../http/errors.js';

/** Equivale a `RolesGuard` + `@Roles`: sin roles basta con estar autenticado. */
export function authorize(...roles: UserRole[]): RequestHandler {
  return (req, _res, next) => {
    if (!roles.length) {
      next();
      return;
    }
    const usuario = req.user;
    if (!usuario || !roles.includes(usuario.role)) {
      next(new ForbiddenError('No tienes permiso para esta acción'));
      return;
    }
    next();
  };
}
