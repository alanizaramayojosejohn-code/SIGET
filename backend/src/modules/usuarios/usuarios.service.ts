import type { CatalogosRepository } from '../catalogos/catalogos.repository.js';
import type { ConfigApp } from '../../config/entorno.js';
import type { Identidad } from '../../core/autenticacion/tipos.js';
import {
  ErrorSolicitudInvalida,
  ErrorConflicto,
  ErrorNoEncontrado,
} from '../../core/http/errores.js';
import type { ActualizarUsuarioDto } from './dto/actualizar-usuario.dto.js';
import type { CrearUsuarioDto } from './dto/crear-usuario.dto.js';
import type { Usuario } from './usuario.entity.js';
import { ROLES_EXCLUSIVOS, rolesDe, type RolUsuario as RolUsuario } from './rol-usuario.js';
import type { UsuariosRepository } from './usuarios.repository.js';

const VIOLACION_UNICA_POSTGRES = '23505';
const REFRESCO_ACCESO_MS = 5 * 60 * 1000;

/** Vista del usuario que expone la API (DTO de salida; no es la entidad de TypeORM). */
const aVistaUsuario = (usuario: Usuario) => ({
  id: usuario.id,
  correo: usuario.correo,
  nombre: usuario.nombre,
  rol: usuario.rol,
  rolesExtra: usuario.rolesExtra ?? [],
  roles: rolesDe(usuario),
  codigoEstudiante: usuario.codigoEstudiante,
  area: usuario.area,
  carrera: usuario.carrera,
  mencion: usuario.mencion,
  activo: usuario.activo,
  debeCambiarPassword: usuario.debeCambiarPassword,
  uidFirebase: usuario.uidFirebase,
  ultimoAccesoEn: usuario.ultimoAccesoEn,
  creadoEn: usuario.creadoEn,
  actualizadoEn: usuario.actualizadoEn,
});

/** Quita repetidos y el rol principal de la lista de adicionales; rechaza combinaciones no permitidas. */
function normalizarRoles(principal: RolUsuario, adicionales: RolUsuario[] = []): RolUsuario[] {
  const extras = [...new Set(adicionales)].filter((rol) => rol !== principal);
  if (extras.length && [principal, ...extras].some((rol) => ROLES_EXCLUSIVOS.includes(rol))) {
    throw new ErrorSolicitudInvalida('Un universitario no puede combinar su rol con otros');
  }
  return extras;
}

/** Lógica de usuarios: alta, edición, pre-registro y resolución de identidades. */
export class UsuariosService {
  constructor(
    private readonly repository: UsuariosRepository,
    private readonly config: ConfigApp,
    private readonly catalogos: CatalogosRepository,
  ) {}

  /** La carrera y la mención deben existir en el catálogo, y la mención pertenecer a esa carrera. */
  private async validarCarreraYMencion(carrera: string | null, mencion: string | null): Promise<void> {
    if (!carrera) {
      if (mencion) throw new ErrorSolicitudInvalida('Indica la carrera de la mención');
      return;
    }
    const encontrada = (await this.catalogos.listarCarreras()).find((c) => c.nombre === carrera);
    if (!encontrada) throw new ErrorSolicitudInvalida('La carrera no está en el catálogo');
    if (mencion && !encontrada.menciones.some((m) => m.nombre === mencion)) {
      throw new ErrorSolicitudInvalida('La mención no pertenece a esa carrera');
    }
  }

  /** Lista los usuarios (opcionalmente filtrados por roles), respondiendo con la vista de usuario. */
  async listar(roles?: RolUsuario[]) {
    return (await this.repository.listar(roles)).map(aVistaUsuario);
  }

  async obtener(id: string) {
    const usuario = await this.repository.buscarPorId(id);
    if (!usuario) throw new ErrorNoEncontrado('Usuario no encontrado');
    return aVistaUsuario(usuario);
  }

  /** El correo debe ser institucional y no estar en uso por otra cuenta. */
  private async validarEmail(email: string): Promise<void> {
    const dominio = this.config.INSTITUTIONAL_EMAIL_DOMAIN;
    if (!email.endsWith(`@${dominio}`)) {
      throw new ErrorSolicitudInvalida(`Solo se permite el correo institucional (@${dominio})`);
    }
    if (await this.repository.existeCorreo(email)) {
      throw new ErrorConflicto('Ya existe un usuario con ese correo');
    }
  }

  async crear(datos: CrearUsuarioDto) {
    await this.validarEmail(datos.correo);
    if (
      datos.codigoEstudiante &&
      (await this.repository.existeCodigoEstudiante(datos.codigoEstudiante))
    ) {
      throw new ErrorConflicto(
        'Ese código universitario ya está asignado a otro usuario',
      );
    }

    const career = datos.carrera?.trim() || null;
    const mention = datos.mencion?.trim() || null;
    await this.validarCarreraYMencion(career, mention);

    try {
      return aVistaUsuario(
        await this.repository.crear({
          uidFirebase: null,
          correo: datos.correo,
          nombre: datos.nombre,
          rol: datos.rol,
          rolesExtra: normalizarRoles(datos.rol, datos.rolesExtra),
          codigoEstudiante: datos.codigoEstudiante ?? null,
          area: datos.area?.trim() || null,
          carrera: career,
          mencion: mention,
          ultimoAccesoEn: null,
        }),
      );
    } catch (error) {
      if ((error as { code?: string }).code === VIOLACION_UNICA_POSTGRES) {
        throw new ErrorConflicto(
          'Ya existe un usuario con ese correo o código universitario',
        );
      }
      throw error;
    }
  }

  async actualizar(id: string, datos: ActualizarUsuarioDto) {
    const usuario = await this.repository.buscarPorId(id);
    if (!usuario) throw new ErrorNoEncontrado('Usuario no encontrado');
    const { carrera: career, mencion: mention, correo: email, ...resto } = datos;
    if (email !== undefined && email !== usuario.correo) {
      if (usuario.uidFirebase) {
        throw new ErrorConflicto('La cuenta ya inició sesión: su correo no se puede cambiar');
      }
      await this.validarEmail(email);
      usuario.correo = email;
    }
    Object.assign(usuario, resto);
    if (career !== undefined) usuario.carrera = career?.trim() || null;
    if (mention !== undefined) usuario.mencion = mention?.trim() || null;
    // Si se quita la carrera, la mención deja de tener sentido.
    if (career !== undefined && !usuario.carrera && mention === undefined) usuario.mencion = null;
    if (career !== undefined || mention !== undefined) {
      await this.validarCarreraYMencion(usuario.carrera, usuario.mencion);
    }
    usuario.rolesExtra = normalizarRoles(usuario.rol, usuario.rolesExtra);
    try {
      return aVistaUsuario(await this.repository.guardar(usuario));
    } catch (error) {
      if ((error as { code?: string }).code === VIOLACION_UNICA_POSTGRES) {
        throw new ErrorConflicto(
          'Ya existe un usuario con ese correo o código universitario',
        );
      }
      throw error;
    }
  }

  /** La persona ya eligió su propia contraseña: se levanta la restricción de la provisional. */
  async marcarPasswordCambiada(usuario: Usuario): Promise<void> {
    usuario.debeCambiarPassword = false;
    await this.repository.quitarObligacionDeCambiarPassword(usuario.id);
  }

  /** Registra el acceso del usuario; escribe como máximo una vez cada `REFRESCO_ACCESO_MS`. */
  async registrarAcceso(usuario: Usuario): Promise<void> {
    const ahora = new Date();
    if (
      usuario.ultimoAccesoEn &&
      ahora.getTime() - usuario.ultimoAccesoEn.getTime() < REFRESCO_ACCESO_MS
    )
      return;
    usuario.ultimoAccesoEn = ahora;
    await this.repository.fijarUltimoAcceso(usuario.id, ahora);
  }

  /**
   * Devuelve el usuario de esta identidad de Firebase; si es su primer ingreso lo crea.
   * Todo usuario nuevo es «universitario», salvo `BOOTSTRAP_ADMIN_EMAIL`.
   */
  async obtenerOCrear({ uid, correo, nombre: name }: Identidad): Promise<Usuario> {
    const existente = await this.repository.buscarPorUidFirebase(uid);
    if (existente) return existente;

    const preregistrado = await this.repository.buscarPorCorreo(correo);
    if (preregistrado && preregistrado.uidFirebase === null) {
      if (await this.repository.enlazarFirebase(preregistrado.id, uid)) {
        preregistrado.uidFirebase = uid;
        return preregistrado;
      }
      const ganador = await this.repository.buscarPorUidFirebase(uid);
      if (ganador) return ganador;
      throw new ErrorConflicto('Ya existe una cuenta con este correo');
    }

    const correoAdmin = this.config.BOOTSTRAP_ADMIN_EMAIL;
    const datosNuevos = {
      uidFirebase: uid,
      correo,
      codigoEstudiante: null,
      area: null,
      carrera: null,
      mencion: null,
      ultimoAccesoEn: null,
      nombre: name?.trim() || correo.split('@')[0],
      rolesExtra: [] as RolUsuario[],
      rol: (correoAdmin && correoAdmin === correo ? 'administrador' : 'universitario') as RolUsuario,
    };

    try {
      return await this.repository.crear(datosNuevos);
    } catch (error) {
      if ((error as { code?: string }).code === VIOLACION_UNICA_POSTGRES) {
        const creado = await this.repository.buscarPorUidFirebase(uid);
        if (creado) return creado;
        throw new ErrorConflicto('Ya existe una cuenta con este correo');
      }
      throw error;
    }
  }
}
