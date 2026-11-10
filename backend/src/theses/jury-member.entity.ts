import { Column, Entity, JoinColumn, ManyToOne, Unique, type Relation } from 'typeorm';
import { BaseEntity } from '../database/base.entity.js';
import { User } from '../users/user.entity.js';
import { JURY_ROLES, type JuryRole } from './thesis.constants.js';
import { Thesis } from './thesis.entity.js';

/** Miembro del jurado designado para una tesis. Cada tesis tiene presidente, secretario y vocal. */
@Entity('jury_members')
@Unique(['thesisId', 'jurorId'])
@Unique(['thesisId', 'role'])
export class JuryMember extends BaseEntity {
  @Column({ name: 'thesis_id', type: 'uuid' })
  thesisId: string;

  @ManyToOne(() => Thesis, (t) => t.jury, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'thesis_id' })
  thesis: Relation<Thesis>;

  @Column({ name: 'juror_id', type: 'uuid' })
  jurorId: string;

  @ManyToOne(() => User, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'juror_id' })
  juror: Relation<User>;

  @Column({ type: 'enum', enum: JURY_ROLES, enumName: 'jury_role' })
  role: JuryRole;
}
