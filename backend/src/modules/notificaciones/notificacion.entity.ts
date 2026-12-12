import { Column, Entity } from 'typeorm';
import { BaseEntity } from '../../database/base.entity.js';

/** Aviso para un usuario: algo que pasó en una tesis suya y que debería atender. */
@Entity('notifications')
export class Notification extends BaseEntity {
  @Column({ name: 'user_id', type: 'uuid' })
  userId: string;

  /** Qué la originó (tarea, revision, sustentacion…), para el icono del frontend. */
  @Column({ type: 'varchar', length: 30 })
  kind: string;

  @Column({ type: 'varchar', length: 200 })
  title: string;

  @Column({ type: 'varchar', length: 500, default: '' })
  detail: string;

  /** Ruta del frontend a la que lleva el aviso. */
  @Column({ type: 'varchar', length: 300, nullable: true })
  link: string | null;

  @Column({ name: 'read_at', type: 'timestamptz', nullable: true })
  readAt: Date | null;
}
