import type { RequestHandler } from 'express';
import type { ConfigApp } from '../../config/entorno.js';
import { CABECERA_ROL_ACTIVO, rolesDe, type RolUsuario } from '../../modules/usuarios/rol-usuario.js';
import type { Usuario } from '../../modules/usuarios/usuario.entity.js';
import { ErrorProhibido, ErrorNoAutenticado } from '../http/errores.js';
import type { VerificadorToken } from './verificador-token.js';
import type { DirectorioUsuarios } from './tipos.js';

/**
 * Con varios roles, el cliente indica con cuál actúa (`X-Active-Role`). Devuelve una copia del usuario
 * cuyo `role` es el activo, de modo que el resto de la API siga trabajando con un único rol. Es una
 * copia: la entidad cargada no se toca, así que el rol principal guardado nunca cambia.
 */
function conRolActivo(usuario: Usuario, solicitado: string | string[] | undefined): Usuario {
  const activo = Array.isArray(solicitado) ? solicitado[0] : solicitado;
  if (!activo || activo === usuario.rol) return usuario;
  if (!rolesDe(usuario).includes(activo as RolUsuario)) {
    throw new ErrorProhibido('No tienes el rol con el que intentas actuar');
  }
  return Object.assign(Object.create(Object.getPrototypeOf(usuario)) as Usuario, usuario, { role: activo as RolUsuario });
}

export interface DependenciasAutenticacion {
  verificador: VerificadorToken;
  usuarios: DirectorioUsuarios;
  config: ConfigApp;
}

export interface OpcionesAutenticacion {
  /** Permite entrar a una cuenta con contraseña provisional (perfil y cambio de contraseña). */
  permitirPasswordPendiente?: boolean;
}

/**
 * Equivale a `AuthGuard`: exige `Authorization: Bearer <token>`, comprueba el
 * correo institucional verificado y deja el usuario de SIGET en `req.user`.
 */
export function autenticar(dependencias: DependenciasAutenticacion, opciones: OpcionesAutenticacion = {}): RequestHandler {
  return async (req, _res, next) => {
    try {
      const token = /^Bearer (\S+)$/.exec(req.headers.authorization ?? '')?.[1];
      if (!token) throw new ErrorNoAutenticado('Falta el token de acceso');

      const identidad = await dependencias.verificador.verificar(token);

      const correo = identidad.correo?.toLowerCase();
      const dominio = dependencias.config.INSTITUTIONAL_EMAIL_DOMAIN;
      if (!correo || !identidad.correoVerificado) throw new ErrorProhibido('El correo no está verificado');
      if (!correo.endsWith(`@${dominio}`)) {
        throw new ErrorProhibido(`Solo se permite el correo institucional (@${dominio})`);
      }

      const usuario = await dependencias.usuarios.obtenerOCrear({ uid: identidad.uid, correo, nombre: identidad.nombre });
      if (!usuario.activo) throw new ErrorProhibido('Tu cuenta está desactivada');

      if (usuario.debeCambiarPassword && !opciones.permitirPasswordPendiente) {
        throw new ErrorProhibido(
          'Debes cambiar tu contraseña provisional antes de continuar',
          'DEBE_CAMBIAR_PASSWORD',
        );
      }

      await dependencias.usuarios.registrarAcceso(usuario);
      req.usuario = conRolActivo(usuario, req.headers[CABECERA_ROL_ACTIVO]);
      next();
    } catch (error) {
      next(error);
    }
  };
}
