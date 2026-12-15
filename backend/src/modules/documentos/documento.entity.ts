import { Column, Entity, JoinColumn, ManyToOne, OneToMany, Unique, type Relation } from 'typeorm';
import { EntidadBase } from '../../database/entidad-base.js';
import { Tesis } from '../tesis/tesis.entity.js';
import {
  ESTADOS_DOCUMENTO,
  TIPOS_DOCUMENTO,
  type EstadoDocumento,
  type TipoDocumento,
} from './constantes.js';
import { AvanceDocumento } from './avance.entity.js';
import { EnvioFormal } from './envio.entity.js';

/**
 * Documento de una etapa de la tesis (`perfil` o `proyecto`). Tiene un historial lineal
 * de avances (borradores), los envíos formales a los tribunales y su propio estado; el
 * estado global de la tesis se deriva de él.
 */
@Entity('documentos_tesis')
@Unique(['tesisId', 'tipo'])
export class DocumentoTesis extends EntidadBase {
  @Column({ type: 'uuid' })
  tesisId: string;

  @ManyToOne(() => Tesis, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'tesis_id' })
  tesis: Relation<Tesis>;

  @Column({ type: 'enum', enum: TIPOS_DOCUMENTO, enumName: 'tipo_documento' })
  tipo: TipoDocumento;

  @Column({
    type: 'enum',
    enum: ESTADOS_DOCUMENTO,
    enumName: 'estado_documento',
    default: 'en_desarrollo',
  })
  estado: EstadoDocumento;

  /** Última versión subida; 0 mientras no haya avances. */
  @Column({ type: 'int', default: 0 })
  versionActual: number;

  /**
   * Avance del último envío formal. Es la instantánea que revisan los tribunales: los
   * avances posteriores no cambian lo que ya se envió.
   */
  @Column({ type: 'uuid', nullable: true })
  avanceAprobadoId: string | null;

  @OneToMany(() => AvanceDocumento, (a) => a.documento)
  avances: AvanceDocumento[];

  @OneToMany(() => EnvioFormal, (e) => e.documento)
  envios: EnvioFormal[];
}
