import { Column, Entity } from 'typeorm';
import { EntidadBase } from '../../database/entidad-base.js';

/** Aviso para un usuario: algo que pasó en una tesis suya y que debería atender. */
@Entity('notificaciones')
export class Notificacion extends EntidadBase {
  @Column({ type: 'uuid' })
  usuarioId: string;

  /** Qué la originó (tarea, revision, sustentacion…), para el icono del frontend. */
  @Column({ type: 'varchar', length: 30 })
  tipo: string;

  @Column({ type: 'varchar', length: 200 })
  titulo: string;

  @Column({ type: 'varchar', length: 500, default: '' })
  detalle: string;

  /** Ruta del frontend a la que lleva el aviso. */
  @Column({ type: 'varchar', length: 300, nullable: true })
  enlace: string | null;

  @Column({ type: 'timestamptz', nullable: true })
  leidaEn: Date | null;
}
