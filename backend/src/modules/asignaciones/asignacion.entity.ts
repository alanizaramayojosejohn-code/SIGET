import { Column, Entity, JoinColumn, ManyToOne, OneToMany, type Relation } from 'typeorm';
import { BaseEntity } from '../../database/base.entity.js';
import { User } from '../usuarios/usuario.entity.js';
import { AssignmentMaterial } from './material-asignacion.entity.js';
import { Task } from './tarea.entity.js';

/** Entrega que un docente crea y asigna a uno o varios estudiantes. */
@Entity('assignments')
export class Assignment extends BaseEntity {
  @Column({ type: 'varchar', length: 200 })
  title: string;

  @Column({ type: 'text', default: '' })
  description: string;

  @Column({ type: 'timestamptz' })
  dueAt: Date;

  @Column({ name: 'created_by', type: 'uuid' })
  createdBy: string;

  @ManyToOne(() => User, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'created_by' })
  creator: Relation<User>;

  @OneToMany(() => Task, (t) => t.assignment)
  tasks: Task[];

  @OneToMany(() => AssignmentMaterial, (m) => m.assignment)
  materials: AssignmentMaterial[];
}
