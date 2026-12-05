import { PrimaryColumn, Column, Entity, ManyToOne, OneToMany, JoinColumn } from 'typeorm';
import { User } from '../users/user.entity.js';
import { Task } from './task.entity.js';
import { AssignmentMaterial } from './assignment-material.entity.js';

@Entity('assignments')
export class Assignment {
  @PrimaryColumn('uuid')
  id: string;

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