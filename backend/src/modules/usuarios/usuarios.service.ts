import type { CatalogosRepository } from '../catalogos/catalogos.repository.js';
import type { AppConfig } from '../../config/env.js';
import type { Identidad } from '../../core/auth/types.js';
import {
  BadRequestError,
  ConflictError,
  NotFoundError,
} from '../../core/http/errors.js';
import type { ActualizarUsuarioDto } from './dto/actualizar-usuario.dto.js';
import type { CrearUsuarioDto } from './dto/crear-usuario.dto.js';
import type { User } from './usuario.entity.js';
import { ROLES_EXCLUSIVOS, rolesDe, type UserRole as RolUsuario } from './rol-usuario.js';
import type { UsuariosRepository } from './usuarios.repository.js';

const VIOLACION_UNICA_POSTGRES = '23505';
const REFRESCO_ACCESO_MS = 5 * 60 * 1000;

/** Vista del usuario que expone la API (DTO de salida; no es la entidad de TypeORM). */
const aVistaUsuario = (usuario: User) => ({
  id: usuario.id,
  email: usuario.email,
  name: usuario.name,
  role: usuario.role,
  extraRoles: usuario.extraRoles ?? [],
  roles: rolesDe(usuario),
  studentCode: usuario.studentCode,
  area: usuario.area,
  career: usuario.career,
  mention: usuario.mention,
  active: usuario.active,
  mustChangePassword: usuario.mustChangePassword,
  firebaseUid: usuario.firebaseUid,
  lastAccessAt: usuario.lastAccessAt,
  createdAt: usuario.createdAt,
  updatedAt: usuario.updatedAt,
});

/** Quita repetidos y el rol principal de la lista de adicionales; rechaza combinaciones no permitidas. */
function normalizarRoles(principal: RolUsuario, adicionales: RolUsuario[] = []): RolUsuario[] {
  const extras = [...new Set(adicionales)].filter((rol) => rol !== principal);
  if (extras.length && [principal, ...extras].some((rol) => ROLES_EXCLUSIVOS.includes(rol))) {
    throw new BadRequestError('Un universitario no puede combinar su rol con otros');
  }
  return extras;
}

/** Lógica de usuarios: alta, edición, pre-registro y resolución de identidades. */
export class UsuariosService {
  constructor(
    private readonly repository: UsuariosRepository,
    private readonly config: AppConfig,
    private readonly catalogos: CatalogosRepository,
  ) {}

  /** La carrera y la mención deben existir en el catálogo, y la mención pertenecer a esa carrera. */
  private async validarCarreraYMencion(carrera: string | null, mencion: string | null): Promise<void> {
    if (!carrera) {
      if (mencion) throw new BadRequestError('Indica la carrera de la mención');
      return;
    }
    const encontrada = (await this.catalogos.listarCarreras()).find((c) => c.nombre === carrera);
    if (!encontrada) throw new BadRequestError('La carrera no está en el catálogo');
    if (mencion && !encontrada.menciones.some((m) => m.nombre === mencion)) {
      throw new BadRequestError('La mención no pertenece a esa carrera');
    }
  }

  /** Lista los usuarios (opcionalmente filtrados por roles), respondiendo con la vista de usuario. */
  async listar(roles?: RolUsuario[]) {
    return (await this.repository.listar(roles)).map(aVistaUsuario);
  }

  async obtener(id: string) {
    const usuario = await this.repository.buscarPorId(id);
    if (!usuario) throw new NotFoundError('Usuario no encontrado');
    return aVistaUsuario(usuario);
  }

  /** El correo debe ser institucional y no estar en uso por otra cuenta. */
  private async validarEmail(email: string): Promise<void> {
    const dominio = this.config.INSTITUTIONAL_EMAIL_DOMAIN;
    if (!email.endsWith(`@${dominio}`)) {
      throw new BadRequestError(`Solo se permite el correo institucional (@${dominio})`);
    }
    if (await this.repository.existeEmail(email)) {
      throw new ConflictError('Ya existe un usuario con ese correo');
    }
  }

  async crear(datos: CrearUsuarioDto) {
    await this.validarEmail(datos.email);
    if (
      datos.studentCode &&
      (await this.repository.existeCodigoEstudiante(datos.studentCode))
    ) {
      throw new ConflictError(
        'Ese código universitario ya está asignado a otro usuario',
      );
    }

    const career = datos.career?.trim() || null;
    const mention = datos.mention?.trim() || null;
    await this.validarCarreraYMencion(career, mention);

    try {
      return aVistaUsuario(
        await this.repository.crear({
          firebaseUid: null,
          email: datos.email,
          name: datos.name,
          role: datos.role,
          extraRoles: normalizarRoles(datos.role, datos.extraRoles),
          studentCode: datos.studentCode ?? null,
          area: datos.area?.trim() || null,
          career,
          mention,
          lastAccessAt: null,
        }),
      );
    } catch (error) {
      if ((error as { code?: string }).code === VIOLACION_UNICA_POSTGRES) {
        throw new ConflictError(
          'Ya existe un usuario con ese correo o código universitario',
        );
      }
      throw error;
    }
  }

  async actualizar(id: string, datos: ActualizarUsuarioDto) {
    const usuario = await this.repository.buscarPorId(id);
    if (!usuario) throw new NotFoundError('Usuario no encontrado');
    const { career, mention, email, ...resto } = datos;
    if (email !== undefined && email !== usuario.email) {
      if (usuario.firebaseUid) {
        throw new ConflictError('La cuenta ya inició sesión: su correo no se puede cambiar');
      }
      await this.validarEmail(email);
      usuario.email = email;
    }
    Object.assign(usuario, resto);
    if (career !== undefined) usuario.career = career?.trim() || null;
    if (mention !== undefined) usuario.mention = mention?.trim() || null;
    // Si se quita la carrera, la mención deja de tener sentido.
    if (career !== undefined && !usuario.career && mention === undefined) usuario.mention = null;
    if (career !== undefined || mention !== undefined) {
      await this.validarCarreraYMencion(usuario.career, usuario.mention);
    }
    usuario.extraRoles = normalizarRoles(usuario.role, usuario.extraRoles);
    try {
      return aVistaUsuario(await this.repository.guardar(usuario));
    } catch (error) {
      if ((error as { code?: string }).code === VIOLACION_UNICA_POSTGRES) {
        throw new ConflictError(
          'Ya existe un usuario con ese correo o código universitario',
        );
      }
      throw error;
    }
  }

  /** La persona ya eligió su propia contraseña: se levanta la restricción de la provisional. */
  async marcarPasswordCambiada(usuario: User): Promise<void> {
    usuario.mustChangePassword = false;
    await this.repository.quitarObligacionDeCambiarPassword(usuario.id);
  }

  /** Registra el acceso del usuario; escribe como máximo una vez cada `REFRESCO_ACCESO_MS`. */
  async registrarAcceso(usuario: User): Promise<void> {
    const ahora = new Date();
    if (
      usuario.lastAccessAt &&
      ahora.getTime() - usuario.lastAccessAt.getTime() < REFRESCO_ACCESO_MS
    )
      return;
    usuario.lastAccessAt = ahora;
    await this.repository.fijarUltimoAcceso(usuario.id, ahora);
  }

  /**
   * Devuelve el usuario de esta identidad de Firebase; si es su primer ingreso lo crea.
   * Todo usuario nuevo es «universitario», salvo `BOOTSTRAP_ADMIN_EMAIL`.
   */
  async obtenerOCrear({ uid, email, name }: Identidad): Promise<User> {
    const existente = await this.repository.buscarPorFirebaseUid(uid);
    if (existente) return existente;

    const preregistrado = await this.repository.buscarPorEmail(email);
    if (preregistrado && preregistrado.firebaseUid === null) {
      if (await this.repository.enlazarFirebase(preregistrado.id, uid)) {
        preregistrado.firebaseUid = uid;
        return preregistrado;
      }
      const ganador = await this.repository.buscarPorFirebaseUid(uid);
      if (ganador) return ganador;
      throw new ConflictError('Ya existe una cuenta con este correo');
    }

    const correoAdmin = this.config.BOOTSTRAP_ADMIN_EMAIL;
    const datosNuevos = {
      firebaseUid: uid,
      email,
      studentCode: null,
      area: null,
      career: null,
      mention: null,
      lastAccessAt: null,
      name: name?.trim() || email.split('@')[0],
      extraRoles: [] as RolUsuario[],
      role: (correoAdmin && correoAdmin === email ? 'administrador' : 'universitario') as RolUsuario,
    };

    try {
      return await this.repository.crear(datosNuevos);
    } catch (error) {
      if ((error as { code?: string }).code === VIOLACION_UNICA_POSTGRES) {
        const creado = await this.repository.buscarPorFirebaseUid(uid);
        if (creado) return creado;
        throw new ConflictError('Ya existe una cuenta con este correo');
      }
      throw error;
    }
  }
}
