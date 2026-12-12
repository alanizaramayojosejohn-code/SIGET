import { Column, Entity, JoinColumn, ManyToOne, Unique, type Relation } from 'typeorm';
import { BaseEntity } from '../../database/base.entity.js';
import { User } from '../usuarios/usuario.entity.js';
import { Task } from './tarea.entity.js';

/** Una versión de archivo subida por el estudiante para una tarea. */
@Entity('submissions')
@Unique(['taskId', 'version'])
export class Submission extends BaseEntity {
  @Column({ name: 'task_id', type: 'uuid' })
  taskId: string;

  @ManyToOne(() => Task, (t) => t.submissions, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'task_id' })
  task: Relation<Task>;

  /** 1, 2, 3… dentro de la misma tarea. */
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

  /** Se subió después de la fecha límite. */
  @Column({ type: 'boolean', default: false })
  late: boolean;

  @Column({ name: 'submitted_by', type: 'uuid' })
  submittedBy: string;

  @ManyToOne(() => User, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'submitted_by' })
  submitter: Relation<User>;
}
