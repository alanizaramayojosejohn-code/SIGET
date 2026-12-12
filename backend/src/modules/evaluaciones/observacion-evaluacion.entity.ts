import { Column, Entity, JoinColumn, ManyToOne, type Relation } from 'typeorm';
import { BaseEntity } from '../../database/base.entity.js';
import { Evaluation } from './evaluacion.entity.js';

/** Un punto que el miembro del jurado pide corregir en el informe. */
@Entity('evaluation_observations')
export class EvaluationObservation extends BaseEntity {
  @Column({ name: 'evaluation_id', type: 'uuid' })
  evaluationId: string;

  @ManyToOne(() => Evaluation, (e) => e.observations, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'evaluation_id' })
  evaluation: Relation<Evaluation>;

  @Column({ type: 'text' })
  detail: string;
}
