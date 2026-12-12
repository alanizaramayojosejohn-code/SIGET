import { Column, Entity, JoinColumn, ManyToOne, OneToMany, Unique, type Relation } from 'typeorm';
import { BaseEntity } from '../../database/base.entity.js';
import { Observation } from '../revisiones/observacion.entity.js';
import { Review } from '../revisiones/revision.entity.js';
import { Tesis } from '../tesis/tesis.entity.js';
import { ESTADOS_TAREA, type EstadoTarea } from './constantes.js';
import { Assignment } from './asignacion.entity.js';
import { Submission } from './entrega.entity.js';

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

  @ManyToOne(() => Tesis, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'thesis_id' })
  thesis: Relation<Tesis>;

  @Column({ type: 'enum', enum: ESTADOS_TAREA, enumName: 'task_status', default: 'pendiente' })
  status: EstadoTarea;

  @OneToMany(() => Submission, (s) => s.task)
  submissions: Submission[];

  @OneToMany(() => Review, (r) => r.task)
  reviews: Review[];

  @OneToMany(() => Observation, (o) => o.task)
  observations: Observation[];
}
