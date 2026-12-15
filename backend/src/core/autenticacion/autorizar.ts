import type { RequestHandler } from 'express';
import type { RolUsuario } from '../../modules/usuarios/rol-usuario.js';
import { ErrorProhibido } from '../http/errores.js';

/** Equivale a `RolesGuard` + `@Roles`: sin roles basta con estar autenticado. */
export function autorizar(...roles: RolUsuario[]): RequestHandler {
  return (req, _res, next) => {
    if (!roles.length) {
      next();
      return;
    }
    const usuario = req.usuario;
    if (!usuario || !roles.includes(usuario.rol)) {
      next(new ErrorProhibido('No tienes permiso para esta acción'));
      return;
    }
    next();
  };
}
