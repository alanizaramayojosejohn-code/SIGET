import { Column, Entity, JoinColumn, ManyToOne, Unique, type Relation } from 'typeorm';
import { BaseEntity } from '../database/base.entity.js';
import { Thesis } from '../theses/thesis.entity.js';
import { User } from '../users/user.entity.js';

/** Una versión del informe final de la tesis, subida por el estudiante (aparte de las entregas). */
@Entity('thesis_reports')
@Unique(['thesisId', 'version'])
export class ThesisReport extends BaseEntity {
  @Column({ name: 'thesis_id', type: 'uuid' })
  thesisId: string;

  @ManyToOne(() => Thesis, (t) => t.reports, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'thesis_id' })
  thesis: Relation<Thesis>;

  /** 1, 2, 3… dentro de la misma tesis. */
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

  @Column({ name: 'uploaded_by', type: 'uuid' })
  uploadedBy: string;

  @ManyToOne(() => User, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'uploaded_by' })
  uploader: Relation<User>;
}
