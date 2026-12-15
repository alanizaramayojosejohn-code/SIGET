import { Column, Entity, JoinColumn, ManyToOne, OneToOne, type Relation } from 'typeorm';
import { BaseEntity } from '../../database/base.entity.js';
import { Tesis } from '../tesis/tesis.entity.js';
import { User } from '../usuarios/usuario.entity.js';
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

  /** Calificación final del tribunal (0–100); solo existe con el acta cerrada. */
  @Column({
    type: 'numeric',
    precision: 5,
    scale: 1,
    nullable: true,
    transformer: { to: (v: number | null) => v, from: (v: string | null) => (v === null ? null : Number(v)) },
  })
  finalScore: number | null;

  @Column({ type: 'enum', enum: RESULTADOS_DEFENSA, enumName: 'defense_result', nullable: true })
  result: ResultadoDefensa | null;

  /** Observaciones del tribunal sobre la defensa (opcional, máximo 500 caracteres). */
  @Column({ type: 'text', default: '' })
  finalObservations: string;

  /** Quién registró la calificación final. */
  @Column({ name: 'graded_by', type: 'uuid', nullable: true })
  gradedBy: string | null;

  @ManyToOne(() => User, { onDelete: 'RESTRICT', nullable: true })
  @JoinColumn({ name: 'graded_by' })
  grader: Relation<User> | null;

  @Column({ name: 'scheduled_by', type: 'uuid' })
  scheduledBy: string;

  @ManyToOne(() => User, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'scheduled_by' })
  scheduler: Relation<User>;
}
