import { Column, Entity, JoinColumn, ManyToOne, Unique, type Relation } from 'typeorm';
import { BaseEntity } from '../../database/base.entity.js';
import { ROLES_TUTOR, type RolTutor } from '../tesis/constantes.js';
import { User } from './usuario.entity.js';

/**
 * Tutor/asesor reservado para un estudiante que todavía no tiene una tesis registrada.
 * Al crearse la tesis, estas filas se trasladan a `thesis_tutors`.
 */
@Entity('student_advisors')
@Unique(['estudianteId', 'tutorId'])
export class StudentAdvisor extends BaseEntity {
  @Column({ name: 'student_id', type: 'uuid' })
  estudianteId: string;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'student_id' })
  estudiante: Relation<User>;

  @Column({ name: 'tutor_id', type: 'uuid' })
  tutorId: string;

  @ManyToOne(() => User, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'tutor_id' })
  tutor: Relation<User>;

  @Column({ name: 'role', type: 'enum', enum: ROLES_TUTOR, enumName: 'thesis_tutor_role', default: 'asesor' })
  rol: RolTutor;
}
