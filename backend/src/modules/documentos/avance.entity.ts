import { Column, Entity, JoinColumn, ManyToOne, OneToMany, Unique, type Relation } from 'typeorm';
import { Task } from '../asignaciones/tarea.entity.js';
import { BaseEntity } from '../../database/base.entity.js';
import { User } from '../usuarios/usuario.entity.js';
import {
  ESTADOS_REVISION_AVANCE,
  ORIGENES_AVANCE,
  type EstadoRevisionAvance,
  type OrigenAvance,
} from './constantes.js';
import { DocumentoTesis } from './documento.entity.js';
import { ObservacionAvance } from './observacion-avance.entity.js';

/** Una versión concreta de un documento de etapa, subida por el estudiante. */
@Entity('document_advances')
@Unique(['documentId', 'version'])
export class AvanceDocumento extends BaseEntity {
  @Column({ name: 'document_id', type: 'uuid' })
  documentId: string;

  @ManyToOne(() => DocumentoTesis, (d) => d.avances, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'document_id' })
  document: Relation<DocumentoTesis>;

  @Column({ type: 'int' })
  version: number;

  @Column({ type: 'varchar', length: 255 })
  originalName: string;

  /** Clave en el almacenamiento; la genera el servidor, nunca el cliente. */
  @Column({ type: 'varchar', length: 300 })
  storageKey: string;

  @Column({ type: 'varchar', length: 100 })
  mimeType: string;

  @Column({ type: 'int' })
  sizeBytes: number;

  @Column({ type: 'text', default: '' })
  comment: string;

  @Column({ type: 'enum', enum: ORIGENES_AVANCE, enumName: 'advance_origin', default: 'libre' })
  origen: OrigenAvance;

  /** Entrega programada a la que responde el avance, si la hay. */
  @Column({ name: 'task_id', type: 'uuid', nullable: true })
  taskId: string | null;

  @ManyToOne(() => Task, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'task_id' })
  task: Relation<Task> | null;

  @Column({ name: 'uploaded_by', type: 'uuid' })
  uploadedBy: string;

  @ManyToOne(() => User, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'uploaded_by' })
  uploader: Relation<User>;

  /** Revisión del tutor sobre esta versión. */
  @Column({
    name: 'review_status',
    type: 'enum',
    enum: ESTADOS_REVISION_AVANCE,
    enumName: 'advance_review_status',
    default: 'pendiente',
  })
  reviewStatus: EstadoRevisionAvance;

  @Column({ name: 'reviewed_by', type: 'uuid', nullable: true })
  reviewedBy: string | null;

  @Column({ name: 'reviewed_at', type: 'timestamptz', nullable: true })
  reviewedAt: Date | null;

  @OneToMany(() => ObservacionAvance, (o) => o.advance)
  observations: ObservacionAvance[];
}
