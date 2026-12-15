import { Column, Entity } from 'typeorm';
import { BaseEntity } from '../../database/base.entity.js';
import { USER_ROLES, type UserRole } from './rol-usuario.js';

@Entity('users')
export class User extends BaseEntity {
  /** Identificador del usuario en Firebase Authentication; `null` mientras está pre-registrado y no ha ingresado. */
  @Column({ type: 'varchar', length: 128, unique: true, nullable: true })
  firebaseUid: string | null;

  /** Correo institucional, siempre en minúsculas. */
  @Column({ type: 'varchar', length: 255, unique: true })
  email: string;

  @Column({ type: 'varchar', length: 200 })
  name: string;

  @Column({ type: 'enum', enum: USER_ROLES, enumName: 'user_role', default: 'universitario' })
  role: UserRole;

  /** Roles adicionales al principal (p. ej. un docente que además integra tribunales). */
  @Column({ type: 'enum', enum: USER_ROLES, enumName: 'user_role', array: true, default: () => "'{}'" })
  extraRoles: UserRole[];

  /** Código universitario del estudiante (solo universitarios). */
  @Column({ type: 'varchar', length: 20, nullable: true, unique: true })
  studentCode: string | null;

  /** Área o especialidad del docente. */
  @Column({ type: 'varchar', length: 120, nullable: true })
  area: string | null;

  /** Carrera del estudiante. */
  @Column({ type: 'varchar', length: 120, nullable: true })
  career: string | null;

  /** Mención del estudiante dentro de su carrera. */
  @Column({ type: 'varchar', length: 120, nullable: true })
  mention: string | null;

  /** Un usuario inactivo no puede usar la API aunque su token sea válido. */
  @Column({ type: 'boolean', default: true })
  active: boolean;

  /** Cuenta creada en lote con contraseña provisional: no puede usar la API hasta cambiarla. */
  @Column({ type: 'boolean', default: false })
  mustChangePassword: boolean;

  /** Última petición autenticada del usuario (se refresca como máximo cada pocos minutos). */
  @Column({ type: 'timestamptz', nullable: true })
  lastAccessAt: Date | null;
}
