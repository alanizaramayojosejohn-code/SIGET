import type { RequestHandler } from 'express';
import type { AppConfig } from '../../config/env.js';
import { CABECERA_ROL_ACTIVO, rolesDe, type UserRole } from '../../modules/usuarios/rol-usuario.js';
import type { User } from '../../modules/usuarios/usuario.entity.js';
import { ForbiddenError, UnauthorizedError } from '../http/errors.js';
import type { TokenVerifier } from './token-verifier.js';
import type { DirectorioUsuarios } from './types.js';

/**
 * Con varios roles, el cliente indica con cuál actúa (`X-Active-Role`). Devuelve una copia del usuario
 * cuyo `role` es el activo, de modo que el resto de la API siga trabajando con un único rol. Es una
 * copia: la entidad cargada no se toca, así que el rol principal guardado nunca cambia.
 */
function conRolActivo(usuario: User, solicitado: string | string[] | undefined): User {
  const activo = Array.isArray(solicitado) ? solicitado[0] : solicitado;
  if (!activo || activo === usuario.role) return usuario;
  if (!rolesDe(usuario).includes(activo as UserRole)) {
    throw new ForbiddenError('No tienes el rol con el que intentas actuar');
  }
  return Object.assign(Object.create(Object.getPrototypeOf(usuario)) as User, usuario, { role: activo as UserRole });
}

export interface AuthenticateDeps {
  verifier: TokenVerifier;
  usuarios: DirectorioUsuarios;
  config: AppConfig;
}

export interface AuthenticateOptions {
  /** Permite entrar a una cuenta con contraseña provisional (perfil y cambio de contraseña). */
  permitirPasswordPendiente?: boolean;
}

/**
 * Equivale a `AuthGuard`: exige `Authorization: Bearer <token>`, comprueba el
 * correo institucional verificado y deja el usuario de SIGET en `req.user`.
 */
export function authenticate(deps: AuthenticateDeps, options: AuthenticateOptions = {}): RequestHandler {
  return async (req, _res, next) => {
    try {
      const token = /^Bearer (\S+)$/.exec(req.headers.authorization ?? '')?.[1];
      if (!token) throw new UnauthorizedError('Falta el token de acceso');

      const identidad = await deps.verifier.verify(token);

      const correo = identidad.email?.toLowerCase();
      const dominio = deps.config.INSTITUTIONAL_EMAIL_DOMAIN;
      if (!correo || !identidad.emailVerified) throw new ForbiddenError('El correo no está verificado');
      if (!correo.endsWith(`@${dominio}`)) {
        throw new ForbiddenError(`Solo se permite el correo institucional (@${dominio})`);
      }

      const usuario = await deps.usuarios.obtenerOCrear({ uid: identidad.uid, email: correo, name: identidad.name });
      if (!usuario.active) throw new ForbiddenError('Tu cuenta está desactivada');

      if (usuario.mustChangePassword && !options.permitirPasswordPendiente) {
        throw new ForbiddenError({
          message: 'Debes cambiar tu contraseña provisional antes de continuar',
          code: 'PASSWORD_CHANGE_REQUIRED',
        });
      }

      await deps.usuarios.registrarAcceso(usuario);
      req.user = conRolActivo(usuario, req.headers[CABECERA_ROL_ACTIVO]);
      next();
    } catch (error) {
      next(error);
    }
  };
}
