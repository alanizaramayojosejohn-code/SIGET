import { Column, Entity, JoinColumn, ManyToOne, OneToMany, Unique, type Relation } from 'typeorm';
import { BaseEntity } from '../../database/base.entity.js';
import { ThesisReport } from '../reportes/informe-tesis.entity.js';
import { Tesis } from '../tesis/tesis.entity.js';
import { User } from '../usuarios/usuario.entity.js';
import { EvaluationObservation } from './observacion-evaluacion.entity.js';
import { VERDICTS, type Scores, type Verdict } from './rubric.js';

/**
 * Evaluación de un miembro del jurado sobre una versión del informe final. Cada miembro evalúa por
 * su cuenta; cuando los tres dictaminan se decide el estado de la tesis.
 */
@Entity('evaluations')
@Unique(['thesisId', 'jurorId', 'reportId'])
export class Evaluation extends BaseEntity {
  @Column({ name: 'thesis_id', type: 'uuid' })
  thesisId: string;

  @ManyToOne(() => Tesis, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'thesis_id' })
  thesis: Relation<Tesis>;

  @Column({ name: 'juror_id', type: 'uuid' })
  jurorId: string;

  @ManyToOne(() => User, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'juror_id' })
  juror: Relation<User>;

  /** Versión del informe que se evalúa. */
  @Column({ name: 'report_id', type: 'uuid' })
  reportId: string;

  @ManyToOne(() => ThesisReport, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'report_id' })
  report: Relation<ThesisReport>;

  /** Nota 0–20 por criterio (clave = id del criterio); un criterio sin clave aún no se califica. */
  @Column({ type: 'jsonb', default: {} })
  scores: Scores;

  @Column({ type: 'enum', enum: VERDICTS, enumName: 'evaluation_verdict', nullable: true })
  verdict: Verdict | null;

  /** Promedio ponderado final; solo existe una vez emitido el dictamen. */
  @Column({
    type: 'numeric',
    precision: 4,
    scale: 1,
    nullable: true,
    transformer: { to: (v: number | null) => v, from: (v: string | null) => (v === null ? null : Number(v)) },
  })
  finalScore: number | null;

  @Column({ type: 'timestamptz', nullable: true })
  submittedAt: Date | null;

  @OneToMany(() => EvaluationObservation, (o) => o.evaluation)
  observations: EvaluationObservation[];
}
