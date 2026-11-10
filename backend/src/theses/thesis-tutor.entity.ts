import { Column, Entity, JoinColumn, ManyToOne, Unique, type Relation } from 'typeorm';
import { BaseEntity } from '../database/base.entity.js';
import { User } from '../users/user.entity.js';
import { TUTOR_ROLES, type TutorRole } from './thesis.constants.js';
import { Thesis } from './thesis.entity.js';

@Entity('thesis_tutors')
@Unique(['thesisId', 'tutorId'])
export class ThesisTutor extends BaseEntity {
  @Column({ name: 'thesis_id', type: 'uuid' })
  thesisId: string;

  @ManyToOne(() => Thesis, (t) => t.tutors, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'thesis_id' })
  thesis: Relation<Thesis>;

  @Column({ name: 'tutor_id', type: 'uuid' })
  tutorId: string;

  @ManyToOne(() => User, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'tutor_id' })
  tutor: Relation<User>;

  @Column({ type: 'enum', enum: TUTOR_ROLES, enumName: 'thesis_tutor_role' })
  role: TutorRole;
}
