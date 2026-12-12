import { Column, Entity, JoinColumn, ManyToOne, Unique, type Relation } from 'typeorm';
import { BaseEntity } from '../../database/base.entity.js';
import { User } from '../usuarios/usuario.entity.js';
import { DocumentoTesis } from './documento.entity.js';
import { AvanceDocumento } from './avance.entity.js';
import {
  DECISIONES_DICTAMEN,
  ETAPAS_DICTAMEN,
  type DecisionDictamen,
  type EtapaDictamen,
} from './constantes.js';

/**
 * Dictamen de una etapa: aprobación/observación del tutor o voto individual del jurado.
 * Un actor emite como máximo un dictamen por versión y etapa.
 */
@Entity('document_decisions')
@Unique(['advanceId', 'stage', 'actorId'])
export class DictamenDocumento extends BaseEntity {
  @Column({ name: 'document_id', type: 'uuid' })
  documentId: string;

  @ManyToOne(() => DocumentoTesis, (d) => d.dictamenes, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'document_id' })
  document: Relation<DocumentoTesis>;

  /** Versión sobre la que se dictamina. */
  @Column({ name: 'advance_id', type: 'uuid' })
  advanceId: string;

  @ManyToOne(() => AvanceDocumento, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'advance_id' })
  advance: Relation<AvanceDocumento>;

  @Column({ type: 'enum', enum: ETAPAS_DICTAMEN, enumName: 'decision_stage' })
  stage: EtapaDictamen;

  @Column({ type: 'enum', enum: DECISIONES_DICTAMEN, enumName: 'decision_kind' })
  decision: DecisionDictamen;

  @Column({ type: 'text', default: '' })
  comment: string;

  @Column({ name: 'actor_id', type: 'uuid' })
  actorId: string;

  @ManyToOne(() => User, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'actor_id' })
  actor: Relation<User>;
}
