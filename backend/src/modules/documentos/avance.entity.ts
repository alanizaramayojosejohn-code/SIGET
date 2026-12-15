import { Column, Entity, JoinColumn, ManyToOne, OneToMany, Unique, type Relation } from 'typeorm';
import { Tarea } from '../asignaciones/tarea.entity.js';
import { EntidadBase } from '../../database/entidad-base.js';
import { Usuario } from '../usuarios/usuario.entity.js';
import {
  ESTADOS_REVISION_AVANCE,
  ORIGENES_AVANCE,
  type EstadoRevisionAvance,
  type OrigenAvance,
} from './constantes.js';
import { DocumentoTesis } from './documento.entity.js';
import { ObservacionAvance } from './observacion-avance.entity.js';

/** Una versión concreta de un documento de etapa, subida por el estudiante. */
@Entity('avances_documento')
@Unique(['documentoId', 'version'])
export class AvanceDocumento extends EntidadBase {
  @Column({ type: 'uuid' })
  documentoId: string;

  @ManyToOne(() => DocumentoTesis, (d) => d.avances, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'documento_id' })
  documento: Relation<DocumentoTesis>;

  @Column({ type: 'int' })
  version: number;

  @Column({ type: 'varchar', length: 255 })
  nombreOriginal: string;

  /** Clave en el almacenamiento; la genera el servidor, nunca el cliente. */
  @Column({ type: 'varchar', length: 300 })
  claveAlmacenamiento: string;

  @Column({ type: 'varchar', length: 100 })
  tipoMime: string;

  @Column({ type: 'int' })
  tamanoBytes: number;

  @Column({ type: 'text', default: '' })
  comentario: string;

  @Column({ type: 'enum', enum: ORIGENES_AVANCE, enumName: 'origen_avance', default: 'libre' })
  origen: OrigenAvance;

  /** Entrega programada a la que responde el avance, si la hay. */
  @Column({ type: 'uuid', nullable: true })
  tareaId: string | null;

  @ManyToOne(() => Tarea, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'tarea_id' })
  tarea: Relation<Tarea> | null;

  @Column({ type: 'uuid' })
  subidoPor: string;

  @ManyToOne(() => Usuario, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'subido_por' })
  subidor: Relation<Usuario>;

  /** Revisión del tutor sobre esta versión. */
  @Column({
    type: 'enum',
    enum: ESTADOS_REVISION_AVANCE,
    enumName: 'estado_revision_avance',
    default: 'pendiente',
  })
  estadoRevision: EstadoRevisionAvance;

  @Column({ type: 'uuid', nullable: true })
  revisadoPor: string | null;

  @Column({ type: 'timestamptz', nullable: true })
  revisadoEn: Date | null;

  @OneToMany(() => ObservacionAvance, (o) => o.avance)
  observaciones: ObservacionAvance[];
}
