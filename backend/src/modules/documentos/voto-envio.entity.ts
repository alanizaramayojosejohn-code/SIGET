import { Column, Entity, JoinColumn, ManyToOne, Unique, type Relation } from 'typeorm';
import { BaseEntity } from '../../database/base.entity.js';
import { User } from '../usuarios/usuario.entity.js';
import type { ItemChecklist } from './checklist-perfil.js';
import { DECISIONES_DICTAMEN, type DecisionDictamen } from './constantes.js';
import { EnvioFormal } from './envio.entity.js';

/** Voto de un tribunal sobre un envío formal: aprueba u observa. Cada miembro vota una vez por envío. */
@Entity('submission_votes')
@Unique(['submissionId', 'actorId'])
export class VotoEnvio extends BaseEntity {
  @Column({ name: 'submission_id', type: 'uuid' })
  submissionId: string;

  @ManyToOne(() => EnvioFormal, (e) => e.votos, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'submission_id' })
  envio: Relation<EnvioFormal>;

  @Column({ name: 'decision', type: 'enum', enum: DECISIONES_DICTAMEN, enumName: 'decision_kind' })
  decision: DecisionDictamen;

  @Column({ type: 'text', default: '' })
  comment: string;

  /** Formulario de evaluación del perfil que respalda el voto; `null` en el voto del proyecto. */
  @Column({ type: 'jsonb', nullable: true })
  checklist: ItemChecklist[] | null;

  @Column({ name: 'actor_id', type: 'uuid' })
  actorId: string;

  @ManyToOne(() => User, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'actor_id' })
  actor: Relation<User>;
}
