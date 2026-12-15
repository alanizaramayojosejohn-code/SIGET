import { Column, Entity, JoinColumn, ManyToOne, OneToMany, Unique, type Relation } from 'typeorm';
import { AvanceDocumento } from '../documentos/avance.entity.js';
import { BaseEntity } from '../../database/base.entity.js';
import { Tesis } from '../tesis/tesis.entity.js';
import { ESTADOS_TAREA, type EstadoTarea } from './constantes.js';
import { Assignment } from './asignacion.entity.js';

/** La entrega programada para un estudiante concreto; sus archivos son avances del documento de etapa. */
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

  /** Avances que el estudiante subió respondiendo a esta entrega. */
  @OneToMany(() => AvanceDocumento, (a) => a.task)
  avances: AvanceDocumento[];

}
