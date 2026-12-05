import { In, IsNull, Repository } from 'typeorm';
import type { AppConfig } from '../../config/env.js';
import type { Identidad } from '../../core/auth/types.js';
import { BadRequestError, ConflictError, NotFoundError } from '../../core/http/errors.js';
import type { ActualizarUsuarioDto } from './dto/actualizar-usuario.dto.js';
import type { CrearUsuarioDto } from './dto/crear-usuario.dto.js';
import { User } from '../../users/user.entity.js';
import type { UserRole as RolUsuario } from '../../users/user-role.js';

const VIOLACION_UNICA_POSTGRES = '23505';
const REFRESCO_ACCESO_MS = 5 * 60 * 1000;

/** Lógica de usuarios: alta, edición, pre-registro y resolución de identidades. */
export class UsuariosService {
  constructor(
    private readonly usuarios: Repository<User>,
    private readonly config: AppConfig,
  ) {}

  listar(roles?: RolUsuario[]) {
    return this.usuarios.find({ where: roles?.length ? { role: In(roles) } : {}, order: { createdAt: 'ASC' } });
  }

  async obtener(id: string) {
    const usuario = await this.usuarios.findOneBy({ id });
    if (!usuario) throw new NotFoundError('Usuario no encontrado');
    return usuario;
  }

  async crear(datos: CrearUsuarioDto) {
    const dominio = this.config.INSTITUTIONAL_EMAIL_DOMAIN;
    if (!datos.email.endsWith(`@${dominio}`)) {
      throw new BadRequestError(`Solo se permite el correo institucional (@${dominio})`);
    }
    if (await this.usuarios.existsBy({ email: datos.email })) {
      throw new ConflictError('Ya existe un usuario con ese correo');
    }
    if (datos.studentCode && (await this.usuarios.existsBy({ studentCode: datos.studentCode }))) {
      throw new ConflictError('Ese código universitario ya está asignado a otro usuario');
    }

    try {
      return await this.usuarios.save(
        this.usuarios.create({
          firebaseUid: null,
          email: datos.email,
          name: datos.name,
          role: datos.role,
          studentCode: datos.studentCode ?? null,
          area: datos.area?.trim() || null,
          lastAccessAt: null,
        }),
      );
    } catch (error) {
      if ((error as { code?: string }).code === VIOLACION_UNICA_POSTGRES) {
        throw new ConflictError('Ya existe un usuario con ese correo o código universitario');
      }
      throw error;
    }
  }

  async actualizar(id: string, datos: ActualizarUsuarioDto) {
    const usuario = await this.obtener(id);
    Object.assign(usuario, datos);
    try {
      return await this.usuarios.save(usuario);
    } catch (error) {
      if ((error as { code?: string }).code === VIOLACION_UNICA_POSTGRES) {
        throw new ConflictError('Ese código universitario ya está asignado a otro usuario');
      }
      throw error;
    }
  }

  /** La persona ya eligió su propia contraseña: se levanta la restricción de la provisional. */
  async marcarPasswordCambiada(usuario: User): Promise<void> {
    usuario.mustChangePassword = false;
    await this.usuarios.update({ id: usuario.id }, { mustChangePassword: false });
  }

  /** Registra el acceso del usuario; escribe como máximo una vez cada `REFRESCO_ACCESO_MS`. */
  async registrarAcceso(usuario: User): Promise<void> {
    const ahora = new Date();
    if (usuario.lastAccessAt && ahora.getTime() - usuario.lastAccessAt.getTime() < REFRESCO_ACCESO_MS) return;
    usuario.lastAccessAt = ahora;
    await this.usuarios.update({ id: usuario.id }, { lastAccessAt: ahora });
  }

  /**
   * Devuelve el usuario de esta identidad de Firebase; si es su primer ingreso lo crea.
   * Todo usuario nuevo es «universitario», salvo `BOOTSTRAP_ADMIN_EMAIL`.
   */
  async obtenerOCrear({ uid, email, name }: Identidad): Promise<User> {
    const existente = await this.usuarios.findOneBy({ firebaseUid: uid });
    if (existente) return existente;

    const preregistrado = await this.usuarios.findOneBy({ email });
    if (preregistrado && preregistrado.firebaseUid === null) {
      const enlazado = await this.usuarios.update(
        { id: preregistrado.id, firebaseUid: IsNull() },
        { firebaseUid: uid },
      );
      if (enlazado.affected) {
        preregistrado.firebaseUid = uid;
        return preregistrado;
      }
      const ganador = await this.usuarios.findOneBy({ firebaseUid: uid });
      if (ganador) return ganador;
      throw new ConflictError('Ya existe una cuenta con este correo');
    }

    const correoAdmin = this.config.BOOTSTRAP_ADMIN_EMAIL;
    const usuario = this.usuarios.create({
      firebaseUid: uid,
      email,
      studentCode: null,
      area: null,
      lastAccessAt: null,
      name: name?.trim() || email.split('@')[0],
      role: correoAdmin && correoAdmin === email ? 'administrador' : 'universitario',
    });

    try {
      return await this.usuarios.save(usuario);
    } catch (error) {
      if ((error as { code?: string }).code === VIOLACION_UNICA_POSTGRES) {
        const creado = await this.usuarios.findOneBy({ firebaseUid: uid });
        if (creado) return creado;
        throw new ConflictError('Ya existe una cuenta con este correo');
      }
      throw error;
    }
  }
}
