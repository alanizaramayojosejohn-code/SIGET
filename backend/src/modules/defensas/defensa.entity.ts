import { Column, Entity, JoinColumn, ManyToOne, OneToMany, OneToOne, type Relation } from 'typeorm';
import { BaseEntity } from '../../database/base.entity.js';
import { Tesis } from '../tesis/tesis.entity.js';
import { User } from '../usuarios/usuario.entity.js';
import { DefenseScore } from './puntaje-defensa.entity.js';
import {
  MODALIDADES_DEFENSA,
  RESULTADOS_DEFENSA,
  ESTADOS_DEFENSA,
  type ModalidadDefensa,
  type ResultadoDefensa,
  type EstadoDefensa,
} from './constantes.js';

/** Defensa de una tesis: fecha, lugar y modalidad. Cada tesis tiene una sola. */
@Entity('defenses')
export class Defense extends BaseEntity {
  @Column({ name: 'thesis_id', type: 'uuid', unique: true })
  thesisId: string;

  @OneToOne(() => Tesis, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'thesis_id' })
  thesis: Relation<Tesis>;

  @Column({ type: 'timestamptz' })
  startsAt: Date;

  @Column({ type: 'enum', enum: MODALIDADES_DEFENSA, enumName: 'defense_mode' })
  mode: ModalidadDefensa;

  /** Aula, auditorio o enlace de la sala virtual. */
  @Column({ type: 'varchar', length: 200 })
  place: string;

  @Column({ type: 'text', default: '' })
  note: string;

  @Column({ type: 'enum', enum: ESTADOS_DEFENSA, enumName: 'defense_status', default: 'programada' })
  status: EstadoDefensa;

  /** Cuántas veces se cambió la fecha/hora. El máximo lo valida el servicio. */
  @Column({ name: 'reschedule_count', type: 'int', default: 0 })
  rescheduleCount: number;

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

  @Column({ type: 'enum', enum: RESULTADOS_DEFENSA, enumName: 'defense_result', nullable: true })
  result: ResultadoDefensa | null;

  @OneToMany(() => DefenseScore, (s) => s.defense)
  scores: DefenseScore[];

  @Column({ name: 'scheduled_by', type: 'uuid' })
  scheduledBy: string;

  @ManyToOne(() => User, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'scheduled_by' })
  scheduler: Relation<User>;
}
