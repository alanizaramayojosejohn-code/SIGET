import { DataSource, EntityManager, IsNull } from 'typeorm';
import type { RolUsuario } from './rol-usuario.js';
import { Usuario } from './usuario.entity.js';

/** Datos mínimos de un usuario para validar altas masivas. */
export type CorreoYCodigo = Pick<Usuario, 'correo' | 'codigoEstudiante'>;
export type DocenteActivo = Pick<Usuario, 'id' | 'correo' | 'nombre'>;

/** Acceso a datos de usuarios, con consultas con nombre de dominio. */
export class UsuariosRepository {
  constructor(
    private readonly db: DataSource,
    private readonly manager: EntityManager = db.manager,
  ) {}

  private get repo() {
    return this.manager.getRepository(Usuario);
  }

  // ── Lectura ──────────────────────────────────────────────────

  /** Usuarios por antigüedad; con `roles`, solo los de esos roles. */
  listar(roles?: RolUsuario[]): Promise<Usuario[]> {
    const qb = this.repo.createQueryBuilder('u').orderBy('u.creadoEn', 'ASC');
    // Cuenta también a quien tiene el rol como adicional (p. ej. un docente que además es jurado).
    if (roles?.length) qb.where('(u.rol IN (:...roles) OR u.rolesExtra && CAST(:roles AS rol_usuario[]))', { roles });
    return qb.getMany();
  }

  buscarPorId(id: string): Promise<Usuario | null> {
    return this.repo.findOneBy({ id });
  }

  /** Los usuarios que existan entre estos ids (los que no existan simplemente no vienen). */
  buscarPorIds(ids: string[]): Promise<Usuario[]> {
    return this.repo.findBy(ids.map((id) => ({ id })));
  }

  buscarPorUidFirebase(uid: string): Promise<Usuario | null> {
    return this.repo.findOneBy({ uidFirebase: uid });
  }

  buscarPorCorreo(email: string): Promise<Usuario | null> {
    return this.repo.findOneBy({ correo: email });
  }

  existeCorreo(email: string): Promise<boolean> {
    return this.repo.existsBy({ correo: email });
  }

  existeCodigoEstudiante(codigo: string): Promise<boolean> {
    return this.repo.existsBy({ codigoEstudiante: codigo });
  }

  /** Correo y código de todos los usuarios, para detectar duplicados en una importación. */
  listarCorreosYCodigos(): Promise<CorreoYCodigo[]> {
    return this.repo.find({ select: { correo: true, codigoEstudiante: true } });
  }

  /** Docentes activos (los que pueden ser asesores). */
  listarDocentesActivos(): Promise<DocenteActivo[]> {
    return this.repo
      .createQueryBuilder('u')
      .select(['u.id', 'u.correo', 'u.nombre'])
      .where(`(u.rol = 'docente' OR 'docente' = ANY(u.rolesExtra)) AND u.activo = true`)
      .getMany();
  }

  // ── Escritura ────────────────────────────────────────────────

  /** Crea y guarda un usuario. */
  crear(datos: Partial<Usuario>): Promise<Usuario> {
    return this.repo.save(this.repo.create(datos));
  }

  guardar(usuario: Usuario): Promise<Usuario> {
    return this.repo.save(usuario);
  }

  async quitarObligacionDeCambiarPassword(id: string): Promise<void> {
    await this.repo.update({ id }, { debeCambiarPassword: false });
  }

  async fijarUltimoAcceso(id: string, fecha: Date): Promise<void> {
    await this.repo.update({ id }, { ultimoAccesoEn: fecha });
  }

  /**
   * Enlaza una cuenta preregistrada con su identidad de Firebase. Devuelve `false` si otra
   * petición la enlazó antes (solo se enlaza mientras no tenga `firebaseUid`).
   */
  async enlazarFirebase(id: string, uid: string): Promise<boolean> {
    const { affected } = await this.repo.update({ id, uidFirebase: IsNull() }, { uidFirebase: uid });
    return Boolean(affected);
  }
}
