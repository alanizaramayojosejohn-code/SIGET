import { Column, Entity, JoinColumn, ManyToOne, Unique, type Relation } from 'typeorm';
import { EntidadBase } from '../../database/entidad-base.js';
import { Usuario } from '../usuarios/usuario.entity.js';
import type { ItemChecklist } from './checklist-perfil.js';
import { DECISIONES_DICTAMEN, type DecisionDictamen } from './constantes.js';
import { EnvioFormal } from './envio.entity.js';

/** Voto de un tribunal sobre un envío formal: aprueba u observa. Cada miembro vota una vez por envío. */
@Entity('votos_envio')
@Unique(['envioId', 'actorId'])
export class VotoEnvio extends EntidadBase {
  @Column({ type: 'uuid' })
  envioId: string;

  @ManyToOne(() => EnvioFormal, (e) => e.votos, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'envio_id' })
  envio: Relation<EnvioFormal>;

  @Column({ type: 'enum', enum: DECISIONES_DICTAMEN, enumName: 'decision_dictamen' })
  decision: DecisionDictamen;

  @Column({ type: 'text', default: '' })
  comentario: string;

  /** Formulario de evaluación del perfil que respalda el voto; `null` en el voto del proyecto. */
  @Column({ type: 'jsonb', nullable: true })
  checklist: ItemChecklist[] | null;

  @Column({ type: 'uuid' })
  actorId: string;

  @ManyToOne(() => Usuario, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'actor_id' })
  actor: Relation<Usuario>;
}
