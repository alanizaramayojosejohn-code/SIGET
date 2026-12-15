import { Column, Entity } from 'typeorm';
import { EntidadBase } from '../../database/entidad-base.js';
import { ROLES_USUARIO, type RolUsuario } from './rol-usuario.js';

@Entity('usuarios')
export class Usuario extends EntidadBase {
  /** Identificador del usuario en Firebase Authentication; `null` mientras está pre-registrado y no ha ingresado. */
  @Column({ type: 'varchar', length: 128, unique: true, nullable: true })
  uidFirebase: string | null;

  /** Correo institucional, siempre en minúsculas. */
  @Column({ type: 'varchar', length: 255, unique: true })
  correo: string;

  @Column({ type: 'varchar', length: 200 })
  nombre: string;

  @Column({ type: 'enum', enum: ROLES_USUARIO, enumName: 'rol_usuario', default: 'universitario' })
  rol: RolUsuario;

  /** Roles adicionales al principal (p. ej. un docente que además integra tribunales). */
  @Column({ type: 'enum', enum: ROLES_USUARIO, enumName: 'rol_usuario', array: true, default: () => "'{}'" })
  rolesExtra: RolUsuario[];

  /** Código universitario del estudiante (solo universitarios). */
  @Column({ type: 'varchar', length: 20, nullable: true, unique: true })
  codigoEstudiante: string | null;

  /** Área o especialidad del docente. */
  @Column({ type: 'varchar', length: 120, nullable: true })
  area: string | null;

  /** Carrera del estudiante. */
  @Column({ type: 'varchar', length: 120, nullable: true })
  carrera: string | null;

  /** Mención del estudiante dentro de su carrera. */
  @Column({ type: 'varchar', length: 120, nullable: true })
  mencion: string | null;

  /** Un usuario inactivo no puede usar la API aunque su token sea válido. */
  @Column({ type: 'boolean', default: true })
  activo: boolean;

  /** Cuenta creada en lote con contraseña provisional: no puede usar la API hasta cambiarla. */
  @Column({ type: 'boolean', default: false })
  debeCambiarPassword: boolean;

  /** Última petición autenticada del usuario (se refresca como máximo cada pocos minutos). */
  @Column({ type: 'timestamptz', nullable: true })
  ultimoAccesoEn: Date | null;
}
