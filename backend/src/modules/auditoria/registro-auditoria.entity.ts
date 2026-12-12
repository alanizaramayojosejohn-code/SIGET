import { Column, CreateDateColumn, Entity, Index, JoinColumn, ManyToOne, PrimaryColumn, type Relation } from 'typeorm';
import { v7 as uuidv7 } from 'uuid';
import { User } from '../usuarios/usuario.entity.js';

export const AUDIT_ACTIONS = ['create', 'update', 'delete'] as const;
export type AuditAction = (typeof AUDIT_ACTIONS)[number];

/** Cambio de un campo: valor anterior y nuevo (`null` al crear / al borrar). */
export type FieldChange = { from: unknown; to: unknown };
export type FieldChanges = Record<string, FieldChange>;

/**
 * Historial de cambios de todo el sistema. Solo se inserta (nunca se edita ni se borra) y se
 * escribe en la misma transacción que el cambio auditado.
 */
@Entity('audit_log')
@Index(['thesisId', 'createdAt'])
@Index(['entity', 'entityId'])
export class AuditLog {
  @PrimaryColumn('uuid')
  id: string = uuidv7();

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;

  /** Tabla de la entidad modificada, p. ej. `theses`. */
  @Column({ type: 'varchar', length: 60 })
  entity: string;

  @Column({ type: 'uuid' })
  entityId: string;

  /** Tesis a la que pertenece el cambio (sin FK: el historial sobrevive a la tesis). */
  @Column({ type: 'uuid', nullable: true })
  thesisId: string | null;

  @Column({ type: 'enum', enum: AUDIT_ACTIONS, enumName: 'audit_action' })
  action: AuditAction;

  /** Quién hizo el cambio; `null` si fue el sistema o el usuario ya no existe. */
  @Column({ type: 'uuid', nullable: true })
  actorId: string | null;

  @ManyToOne(() => User, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'actor_id' })
  actor: Relation<User> | null;

  @Column({ type: 'jsonb' })
  changes: FieldChanges;
}
