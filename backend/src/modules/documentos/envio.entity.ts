import { Column, Entity, JoinColumn, ManyToOne, OneToMany, Unique, type Relation } from 'typeorm';
import { EntidadBase } from '../../database/entidad-base.js';
import { Usuario } from '../usuarios/usuario.entity.js';
import { AvanceDocumento } from './avance.entity.js';
import { ESTADOS_ENVIO, type EstadoEnvio } from './constantes.js';
import { DocumentoTesis } from './documento.entity.js';
import { VotoEnvio } from './voto-envio.entity.js';

/**
 * Un envío formal de una etapa (`perfil` o `proyecto`) a los tribunales. Apunta al avance, ya
 * revisado por el tutor, que se envía; cada reenvío tras una observación es una versión nueva.
 */
@Entity('envios_formales')
@Unique(['documentoId', 'version'])
export class EnvioFormal extends EntidadBase {
  @Column({ type: 'uuid' })
  documentoId: string;

  @ManyToOne(() => DocumentoTesis, (d) => d.envios, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'documento_id' })
  documento: Relation<DocumentoTesis>;

  /** 1, 2, 3… dentro de la etapa. */
  @Column({ type: 'int' })
  version: number;

  /** El avance (borrador revisado) que se envía; el tribunal revisa ese archivo. */
  @Column({ type: 'uuid' })
  avanceId: string;

  @ManyToOne(() => AvanceDocumento, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'avance_id' })
  avance: Relation<AvanceDocumento>;

  @Column({ type: 'enum', enum: ESTADOS_ENVIO, enumName: 'estado_envio' })
  estado: EstadoEnvio;

  @Column({ type: 'uuid' })
  enviadoPor: string;

  @ManyToOne(() => Usuario, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'enviado_por' })
  remitente: Relation<Usuario>;

  @OneToMany(() => VotoEnvio, (v) => v.envio)
  votos: VotoEnvio[];
}
