import { DataSource, EntityManager, IsNull } from 'typeorm';
import type { UserRole } from './rol-usuario.js';
import { User } from './usuario.entity.js';

/** Datos mínimos de un usuario para validar altas masivas. */
export type CorreoYCodigo = Pick<User, 'email' | 'studentCode'>;
export type DocenteActivo = Pick<User, 'id' | 'email' | 'name'>;

/** Acceso a datos de usuarios, con consultas con nombre de dominio. */
export class UsuariosRepository {
  constructor(
    private readonly db: DataSource,
    private readonly manager: EntityManager = db.manager,
  ) {}

  private get repo() {
    return this.manager.getRepository(User);
  }

  // ── Lectura ──────────────────────────────────────────────────

  /** Usuarios por antigüedad; con `roles`, solo los de esos roles. */
  listar(roles?: UserRole[]): Promise<User[]> {
    const qb = this.repo.createQueryBuilder('u').orderBy('u.createdAt', 'ASC');
    // Cuenta también a quien tiene el rol como adicional (p. ej. un docente que además es jurado).
    if (roles?.length) qb.where('(u.role IN (:...roles) OR u.extraRoles && CAST(:roles AS user_role[]))', { roles });
    return qb.getMany();
  }

  buscarPorId(id: string): Promise<User | null> {
    return this.repo.findOneBy({ id });
  }

  /** Los usuarios que existan entre estos ids (los que no existan simplemente no vienen). */
  buscarPorIds(ids: string[]): Promise<User[]> {
    return this.repo.findBy(ids.map((id) => ({ id })));
  }

  buscarPorFirebaseUid(uid: string): Promise<User | null> {
    return this.repo.findOneBy({ firebaseUid: uid });
  }

  buscarPorEmail(email: string): Promise<User | null> {
    return this.repo.findOneBy({ email });
  }

  existeEmail(email: string): Promise<boolean> {
    return this.repo.existsBy({ email });
  }

  existeCodigoEstudiante(codigo: string): Promise<boolean> {
    return this.repo.existsBy({ studentCode: codigo });
  }

  /** Correo y código de todos los usuarios, para detectar duplicados en una importación. */
  listarCorreosYCodigos(): Promise<CorreoYCodigo[]> {
    return this.repo.find({ select: { email: true, studentCode: true } });
  }

  /** Docentes activos (los que pueden ser asesores). */
  listarDocentesActivos(): Promise<DocenteActivo[]> {
    return this.repo
      .createQueryBuilder('u')
      .select(['u.id', 'u.email', 'u.name'])
      .where(`(u.role = 'docente' OR 'docente' = ANY(u.extraRoles)) AND u.active = true`)
      .getMany();
  }

  // ── Escritura ────────────────────────────────────────────────

  /** Crea y guarda un usuario. */
  crear(datos: Partial<User>): Promise<User> {
    return this.repo.save(this.repo.create(datos));
  }

  guardar(usuario: User): Promise<User> {
    return this.repo.save(usuario);
  }

  async quitarObligacionDeCambiarPassword(id: string): Promise<void> {
    await this.repo.update({ id }, { mustChangePassword: false });
  }

  async fijarUltimoAcceso(id: string, fecha: Date): Promise<void> {
    await this.repo.update({ id }, { lastAccessAt: fecha });
  }

  /**
   * Enlaza una cuenta preregistrada con su identidad de Firebase. Devuelve `false` si otra
   * petición la enlazó antes (solo se enlaza mientras no tenga `firebaseUid`).
   */
  async enlazarFirebase(id: string, uid: string): Promise<boolean> {
    const { affected } = await this.repo.update({ id, firebaseUid: IsNull() }, { firebaseUid: uid });
    return Boolean(affected);
  }
}
