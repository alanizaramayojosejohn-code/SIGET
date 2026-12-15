import type { AccountProvisioner } from '../../core/auth/account-provisioner.js';
import { BadRequestError } from '../../core/http/errors.js';
import { rolesDe } from '../usuarios/rol-usuario.js';
import type { User } from '../usuarios/usuario.entity.js';
import type { UsuariosService } from '../usuarios/usuarios.service.js';

export class AuthService {
  constructor(
    private readonly usuarios: UsuariosService,
    private readonly cuentas: AccountProvisioner,
  ) {}

  /** Lo que la API expone del usuario autenticado. */
  perfil(usuario: User) {
    return {
      id: usuario.id,
      name: usuario.name,
      email: usuario.email,
      role: usuario.role,
      roles: rolesDe(usuario),
      mustChangePassword: usuario.mustChangePassword,
      studentCode: usuario.studentCode,
      area: usuario.area,
      lastAccessAt: usuario.lastAccessAt,
      createdAt: usuario.createdAt,
    };
  }

  async cambiarPassword(usuario: User, nuevaPassword: string): Promise<void> {
    const parteLocal = usuario.email.split('@')[0];
    if (
      /sisinf/i.test(nuevaPassword) ||
      nuevaPassword.toLowerCase() === parteLocal ||
      nuevaPassword.toLowerCase() === usuario.email
    ) {
      throw new BadRequestError('Elige una contraseña distinta a la provisional y que no use tu correo');
    }
    if (!usuario.firebaseUid) throw new BadRequestError('Tu cuenta aún no está enlazada');

    await this.cuentas.setPassword(usuario.firebaseUid, nuevaPassword);
    await this.usuarios.marcarPasswordCambiada(usuario);
  }
}
