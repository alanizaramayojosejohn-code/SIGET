import { Column, Entity, JoinColumn, ManyToOne, OneToMany, Unique, type Relation } from 'typeorm';
import { BaseEntity } from '../database/base.entity.js';
import { Observation } from '../reviews/observation.entity.js';
import { Review } from '../reviews/review.entity.js';
import { Thesis } from '../theses/thesis.entity.js';
import { TASK_STATUSES, type TaskStatus } from './assignment.constants.js';
import { Assignment } from './assignment.entity.js';
import { Submission } from './submission.entity.js';

/** La entrega de un estudiante concreto: su estado y sus archivos subidos. */
@Entity('tasks')
@Unique(['assignmentId', 'thesisId'])
export class Task extends BaseEntity {
  @Column({ name: 'assignment_id', type: 'uuid' })
  assignmentId: string;

  @ManyToOne(() => Assignment, (a) => a.tasks, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'assignment_id' })
  assignment: Relation<Assignment>;

  @Column({ name: 'thesis_id', type: 'uuid' })
  thesisId: string;

  @ManyToOne(() => Thesis, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'thesis_id' })
  thesis: Relation<Thesis>;

  @Column({ type: 'enum', enum: TASK_STATUSES, enumName: 'task_status', default: 'pendiente' })
  status: TaskStatus;

  @OneToMany(() => Submission, (s) => s.task)
  submissions: Submission[];

  @OneToMany(() => Review, (r) => r.task)
  reviews: Review[];

  @OneToMany(() => Observation, (o) => o.task)
  observations: Observation[];
}
