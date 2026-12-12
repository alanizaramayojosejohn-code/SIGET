import { Column, Entity, JoinColumn, ManyToOne, OneToMany, Unique, type Relation } from 'typeorm';
import { BaseEntity } from '../../database/base.entity.js';
import { Tesis } from '../tesis/tesis.entity.js';
import {
  ESTADOS_DOCUMENTO,
  TIPOS_DOCUMENTO,
  type EstadoDocumento,
  type TipoDocumento,
} from './constantes.js';
import { AvanceDocumento } from './avance.entity.js';
import { DictamenDocumento } from './dictamen.entity.js';

/**
 * Documento de una etapa de la tesis (`perfil` o `proyecto`). Tiene un historial lineal
 * de avances y su propio estado; el estado global de la tesis se deriva de él.
 */
@Entity('thesis_documents')
@Unique(['thesisId', 'tipo'])
export class DocumentoTesis extends BaseEntity {
  @Column({ name: 'thesis_id', type: 'uuid' })
  thesisId: string;

  @ManyToOne(() => Tesis, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'thesis_id' })
  thesis: Relation<Tesis>;

  @Column({ name: 'type', type: 'enum', enum: TIPOS_DOCUMENTO, enumName: 'document_type' })
  tipo: TipoDocumento;

  @Column({
    name: 'status',
    type: 'enum',
    enum: ESTADOS_DOCUMENTO,
    enumName: 'document_status',
    default: 'en_desarrollo',
  })
  estado: EstadoDocumento;

  /** Última versión subida; 0 mientras no haya avances. */
  @Column({ name: 'current_version', type: 'int', default: 0 })
  currentVersion: number;

  /**
   * Versión aprobada por el tutor y enviada al jurado. Es la instantánea que revisa el
   * jurado: las versiones posteriores no cambian lo que ya se envió.
   */
  @Column({ name: 'approved_advance_id', type: 'uuid', nullable: true })
  approvedAdvanceId: string | null;

  @OneToMany(() => AvanceDocumento, (a) => a.document)
  avances: AvanceDocumento[];

  @OneToMany(() => DictamenDocumento, (d) => d.document)
  dictamenes: DictamenDocumento[];
}
