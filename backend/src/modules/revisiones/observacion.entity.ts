import { Column, Entity, JoinColumn, ManyToOne, type Relation } from 'typeorm';
import { Task } from '../asignaciones/tarea.entity.js';
import { BaseEntity } from '../../database/base.entity.js';
import { Review } from './revision.entity.js';

/** Un punto concreto que el estudiante debe corregir; él mismo lo marca como levantado. */
@Entity('observations')
export class Observation extends BaseEntity {
  @Column({ name: 'review_id', type: 'uuid' })
  reviewId: string;

  @ManyToOne(() => Review, (r) => r.observations, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'review_id' })
  review: Relation<Review>;

  /** Copia del id de la tarea para consultar observaciones sin pasar por la revisión. */
  @Column({ name: 'task_id', type: 'uuid' })
  taskId: string;

  @ManyToOne(() => Task, (t) => t.observations, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'task_id' })
  task: Relation<Task>;

  @Column({ type: 'text' })
  detail: string;

  @Column({ type: 'boolean', default: false })
  resolved: boolean;

  @Column({ type: 'timestamptz', nullable: true })
  resolvedAt: Date | null;
}
