import type { AprovisionadorCuentas } from '../../core/autenticacion/aprovisionador-cuentas.js';
import { ErrorSolicitudInvalida } from '../../core/http/errores.js';
import { rolesDe } from '../usuarios/rol-usuario.js';
import type { Usuario } from '../usuarios/usuario.entity.js';
import type { UsuariosService } from '../usuarios/usuarios.service.js';

export class AuthService {
  constructor(
    private readonly usuarios: UsuariosService,
    private readonly cuentas: AprovisionadorCuentas,
  ) {}

  /** Lo que la API expone del usuario autenticado. */
  perfil(usuario: Usuario) {
    return {
      id: usuario.id,
      nombre: usuario.nombre,
      correo: usuario.correo,
      rol: usuario.rol,
      roles: rolesDe(usuario),
      debeCambiarPassword: usuario.debeCambiarPassword,
      codigoEstudiante: usuario.codigoEstudiante,
      area: usuario.area,
      ultimoAccesoEn: usuario.ultimoAccesoEn,
      creadoEn: usuario.creadoEn,
    };
  }

  async cambiarPassword(usuario: Usuario, nuevaPassword: string): Promise<void> {
    const parteLocal = usuario.correo.split('@')[0];
    if (
      /sisinf/i.test(nuevaPassword) ||
      nuevaPassword.toLowerCase() === parteLocal ||
      nuevaPassword.toLowerCase() === usuario.correo
    ) {
      throw new ErrorSolicitudInvalida('Elige una contraseña distinta a la provisional y que no use tu correo');
    }
    if (!usuario.uidFirebase) throw new ErrorSolicitudInvalida('Tu cuenta aún no está enlazada');

    await this.cuentas.fijarPassword(usuario.uidFirebase, nuevaPassword);
    await this.usuarios.marcarPasswordCambiada(usuario);
  }
}
