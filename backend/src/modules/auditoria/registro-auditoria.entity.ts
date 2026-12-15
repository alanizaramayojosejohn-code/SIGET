import { Column, CreateDateColumn, Entity, Index, JoinColumn, ManyToOne, PrimaryColumn, type Relation } from 'typeorm';
import { v7 as uuidv7 } from 'uuid';
import { Usuario } from '../usuarios/usuario.entity.js';

export const ACCIONES_AUDITORIA = ['crear', 'actualizar', 'eliminar'] as const;
export type AccionAuditoria = (typeof ACCIONES_AUDITORIA)[number];

/** Cambio de un campo: valor anterior y nuevo (`null` al crear / al borrar). */
export type CambioCampo = { desde: unknown; hasta: unknown };
export type CambiosCampos = Record<string, CambioCampo>;

/**
 * Historial de cambios de todo el sistema. Solo se inserta (nunca se edita ni se borra) y se
 * escribe en la misma transacción que el cambio auditado.
 */
@Entity('registro_auditoria')
@Index(['tesisId', 'creadoEn'])
@Index(['entidad', 'entidadId'])
export class RegistroAuditoria {
  @PrimaryColumn('uuid')
  id: string = uuidv7();

  @CreateDateColumn({ type: 'timestamptz' })
  creadoEn: Date;

  /** Tabla de la entidad modificada, p. ej. `tesis`. */
  @Column({ type: 'varchar', length: 60 })
  entidad: string;

  @Column({ type: 'uuid' })
  entidadId: string;

  /** Tesis a la que pertenece el cambio (sin FK: el historial sobrevive a la tesis). */
  @Column({ type: 'uuid', nullable: true })
  tesisId: string | null;

  @Column({ type: 'enum', enum: ACCIONES_AUDITORIA, enumName: 'accion_auditoria' })
  accion: AccionAuditoria;

  /** Quién hizo el cambio; `null` si fue el sistema o el usuario ya no existe. */
  @Column({ type: 'uuid', nullable: true })
  actorId: string | null;

  @ManyToOne(() => Usuario, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'actor_id' })
  actor: Relation<Usuario> | null;

  @Column({ type: 'jsonb' })
  cambios: CambiosCampos;
}
