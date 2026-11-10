import { Column, Entity, JoinColumn, ManyToOne, OneToMany, OneToOne, type Relation } from 'typeorm';
import { BaseEntity } from '../database/base.entity.js';
import { Thesis } from '../theses/thesis.entity.js';
import { User } from '../users/user.entity.js';
import { DefenseScore } from './defense-score.entity.js';
import {
  DEFENSE_MODES,
  DEFENSE_RESULTS,
  DEFENSE_STATUSES,
  type DefenseMode,
  type DefenseResult,
  type DefenseStatus,
} from './defense.constants.js';

/** Sustentación de una tesis: fecha, lugar y modalidad. Cada tesis tiene una sola. */
@Entity('defenses')
export class Defense extends BaseEntity {
  @Column({ name: 'thesis_id', type: 'uuid', unique: true })
  thesisId: string;

  @OneToOne(() => Thesis, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'thesis_id' })
  thesis: Relation<Thesis>;

  @Column({ type: 'timestamptz' })
  startsAt: Date;

  @Column({ type: 'enum', enum: DEFENSE_MODES, enumName: 'defense_mode' })
  mode: DefenseMode;

  /** Aula, auditorio o enlace de la sala virtual. */
  @Column({ type: 'varchar', length: 200 })
  place: string;

  @Column({ type: 'text', default: '' })
  note: string;

  @Column({ type: 'enum', enum: DEFENSE_STATUSES, enumName: 'defense_status', default: 'programada' })
  status: DefenseStatus;

  /** Cuándo se dio por realizada. */
  @Column({ type: 'timestamptz', nullable: true })
  heldAt: Date | null;

  /** Cuándo se cerró el acta. Con el acta cerrada ya no cambian las notas. */
  @Column({ type: 'timestamptz', nullable: true })
  closedAt: Date | null;

  /** Promedio de las tres notas; solo existe con el acta cerrada. */
  @Column({
    type: 'numeric',
    precision: 4,
    scale: 1,
    nullable: true,
    transformer: { to: (v: number | null) => v, from: (v: string | null) => (v === null ? null : Number(v)) },
  })
  finalScore: number | null;

  @Column({ type: 'enum', enum: DEFENSE_RESULTS, enumName: 'defense_result', nullable: true })
  result: DefenseResult | null;

  @OneToMany(() => DefenseScore, (s) => s.defense)
  scores: DefenseScore[];

  @Column({ name: 'scheduled_by', type: 'uuid' })
  scheduledBy: string;

  @ManyToOne(() => User, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'scheduled_by' })
  scheduler: Relation<User>;
}
