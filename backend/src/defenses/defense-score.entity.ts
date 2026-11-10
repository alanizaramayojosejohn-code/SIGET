import { Column, Entity, JoinColumn, ManyToOne, Unique, type Relation } from 'typeorm';
import { BaseEntity } from '../database/base.entity.js';
import { User } from '../users/user.entity.js';
import { Defense } from './defense.entity.js';

/** Nota (0–20) que un miembro del jurado puso en el acta de una sustentación. */
@Entity('defense_scores')
@Unique(['defenseId', 'jurorId'])
export class DefenseScore extends BaseEntity {
  @Column({ name: 'defense_id', type: 'uuid' })
  defenseId: string;

  @ManyToOne(() => Defense, (d) => d.scores, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'defense_id' })
  defense: Relation<Defense>;

  @Column({ name: 'juror_id', type: 'uuid' })
  jurorId: string;

  @ManyToOne(() => User, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'juror_id' })
  juror: Relation<User>;

  @Column({
    type: 'numeric',
    precision: 4,
    scale: 1,
    transformer: { to: (v: number) => v, from: (v: string) => Number(v) },
  })
  score: number;
}
