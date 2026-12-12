import { Column, Entity, JoinColumn, ManyToOne, OneToMany, type Relation } from 'typeorm';
import { Submission } from '../asignaciones/entrega.entity.js';
import { Task } from '../asignaciones/tarea.entity.js';
import { BaseEntity } from '../../database/base.entity.js';
import { User } from '../usuarios/usuario.entity.js';
import { Observation } from './observacion.entity.js';
import { REVIEW_DECISIONS, type ReviewDecision } from './constantes.js';

/** Dictamen del docente sobre una versión entregada: aprueba u observa. */
@Entity('reviews')
export class Review extends BaseEntity {
  @Column({ name: 'task_id', type: 'uuid' })
  taskId: string;

  @ManyToOne(() => Task, (t) => t.reviews, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'task_id' })
  task: Relation<Task>;

  /** Versión que se revisó. */
  @Column({ name: 'submission_id', type: 'uuid' })
  submissionId: string;

  @ManyToOne(() => Submission, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'submission_id' })
  submission: Relation<Submission>;

  @Column({ name: 'reviewer_id', type: 'uuid' })
  reviewerId: string;

  @ManyToOne(() => User, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'reviewer_id' })
  reviewer: Relation<User>;

  @Column({ type: 'enum', enum: REVIEW_DECISIONS, enumName: 'review_decision' })
  decision: ReviewDecision;

  @Column({ type: 'text', default: '' })
  comment: string;

  @OneToMany(() => Observation, (o) => o.review)
  observations: Observation[];
}
