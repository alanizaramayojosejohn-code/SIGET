import { Column, Entity, JoinColumn, ManyToOne, Unique, type Relation } from 'typeorm';
import { BaseEntity } from '../../database/base.entity.js';
import { User } from '../usuarios/usuario.entity.js';
import { Defense } from './defensa.entity.js';

/** Nota (0–20) que un miembro del jurado puso en el acta de una defensa. */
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

  /** Observaciones del jurado sobre la defensa (opcional, máximo 500 caracteres). */
  @Column({ type: 'text', default: '' })
  observations: string;
}
