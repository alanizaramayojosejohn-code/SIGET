import { In, Repository } from 'typeorm';
import type {
  DeepPartial,
  FindManyOptions,
  FindOneOptions,
  FindOptionsWhere,
} from 'typeorm';
import { User } from './usuario.entity.js';
import type { UserRole } from './rol-usuario.js';

/**
 * Wrapper del repositorio de usuarios: acceso a datos con consultas de dominio
 * (por email, código universitario, firebase uid o rol).
 */
export class UsuariosRepository {
  constructor(private readonly repository: Repository<User>) {}

  /** Crea una instancia (parcial) de usuario a partir de un objeto plano. */
  create(entityLike: DeepPartial<User>): User {
    return this.repository.create(entityLike);
  }

  /** Lista los usuarios, opcionalmente filtrados por roles. */
  find(options?: FindManyOptions<User>): Promise<User[]> {
    return this.repository.find(options);
  }

  /** Busca un usuario por sus criterios. */
  findOne(options: FindOneOptions<User>): Promise<User | null> {
    return this.repository.findOne(options);
  }

  /** Busca un usuario único por los criterios dados. */
  findOneBy(where: FindOptionsWhere<User>): Promise<User | null> {
    return this.repository.findOneBy(where);
  }

  /** Guarda un usuario (insert o update). */
  save(entity: User): Promise<User> {
    return this.repository.save(entity);
  }

  /** Busca todos los usuarios que cumplan alguno de los criterios. */
  findBy(where: FindOptionsWhere<User> | FindOptionsWhere<User>[]): Promise<User[]> {
    return this.repository.findBy(where);
  }

  /** Indica si existe un usuario con los criterios dados. */
  existsBy(where: FindOptionsWhere<User>): Promise<boolean> {
    return this.repository.existsBy(where);
  }

  /** Actualiza usuarios que coincidan con los criterios. */
  update(
    criteria: FindOptionsWhere<User>,
    partial: DeepPartial<User>,
  ): Promise<{ affected?: number }> {
    return this.repository.update(criteria, partial);
  }
}
