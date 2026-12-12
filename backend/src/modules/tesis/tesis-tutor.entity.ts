import { Column, Entity, JoinColumn, ManyToOne, Unique, type Relation } from 'typeorm';
import { BaseEntity } from '../../database/base.entity.js';
import { User } from '../usuarios/usuario.entity.js';
import { ROLES_TUTOR, type RolTutor } from './constantes.js';
import { Tesis } from './tesis.entity.js';

@Entity('thesis_tutors')
@Unique(['tesisId', 'tutorId'])
export class TesisTutor extends BaseEntity {
  @Column({ name: 'thesis_id', type: 'uuid' })
  tesisId: string;

  @ManyToOne(() => Tesis, (t) => t.tutores, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'thesis_id' })
  tesis: Relation<Tesis>;

  @Column({ name: 'tutor_id', type: 'uuid' })
  tutorId: string;

  @ManyToOne(() => User, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'tutor_id' })
  tutor: Relation<User>;

  @Column({ name: 'role', type: 'enum', enum: ROLES_TUTOR, enumName: 'thesis_tutor_role' })
  rol: RolTutor;
}
