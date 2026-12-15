import { Column, Entity, JoinColumn, ManyToOne, OneToMany, Unique, type Relation } from 'typeorm';
import { BaseEntity } from '../../database/base.entity.js';
import { User } from '../usuarios/usuario.entity.js';
import { AvanceDocumento } from './avance.entity.js';
import { ESTADOS_ENVIO, type EstadoEnvio } from './constantes.js';
import { DocumentoTesis } from './documento.entity.js';
import { VotoEnvio } from './voto-envio.entity.js';

/**
 * Un envío formal de una etapa (`perfil` o `proyecto`) a los tribunales. Apunta al avance, ya
 * revisado por el tutor, que se envía; cada reenvío tras una observación es una versión nueva.
 */
@Entity('formal_submissions')
@Unique(['documentId', 'version'])
export class EnvioFormal extends BaseEntity {
  @Column({ name: 'document_id', type: 'uuid' })
  documentId: string;

  @ManyToOne(() => DocumentoTesis, (d) => d.envios, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'document_id' })
  document: Relation<DocumentoTesis>;

  /** 1, 2, 3… dentro de la etapa. */
  @Column({ type: 'int' })
  version: number;

  /** El avance (borrador revisado) que se envía; el tribunal revisa ese archivo. */
  @Column({ name: 'advance_id', type: 'uuid' })
  advanceId: string;

  @ManyToOne(() => AvanceDocumento, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'advance_id' })
  advance: Relation<AvanceDocumento>;

  @Column({ name: 'status', type: 'enum', enum: ESTADOS_ENVIO, enumName: 'submission_status' })
  estado: EstadoEnvio;

  @Column({ name: 'sent_by', type: 'uuid' })
  sentBy: string;

  @ManyToOne(() => User, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'sent_by' })
  sender: Relation<User>;

  @OneToMany(() => VotoEnvio, (v) => v.envio)
  votos: VotoEnvio[];
}
