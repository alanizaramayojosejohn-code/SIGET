import { Column, Entity, JoinColumn, ManyToOne, type Relation } from 'typeorm';
import { EntidadBase } from '../../database/entidad-base.js';
import { Usuario } from '../usuarios/usuario.entity.js';
import { DocumentoTesis } from './documento.entity.js';
import { AvanceDocumento } from './avance.entity.js';
import {
  ESTADOS_OBSERVACION,
  TIPOS_OBSERVACION,
  type EstadoObservacion,
  type TipoObservacion,
} from './constantes.js';

/** Coordenadas normalizadas (0–1) de una zona del documento. */
export interface AnclajeObservacion {
  pagina?: number;
  x?: number;
  y?: number;
  ancho?: number;
  alto?: number;
  /** Texto seleccionado o cita que contextualiza la observación. */
  cita?: string;
}

/** Observación del tutor o del jurado sobre una versión concreta de un documento. */
@Entity('observaciones_avance')
export class ObservacionAvance extends EntidadBase {
  @Column({ type: 'uuid' })
  avanceId: string;

  @ManyToOne(() => AvanceDocumento, (a) => a.observaciones, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'avance_id' })
  avance: Relation<AvanceDocumento>;

  /** Copia del documento para consultas sin pasar por el avance. */
  @Column({ type: 'uuid' })
  documentoId: string;

  @ManyToOne(() => DocumentoTesis, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'documento_id' })
  documento: Relation<DocumentoTesis>;

  @Column({ type: 'uuid' })
  autorId: string;

  @ManyToOne(() => Usuario, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'autor_id' })
  autor: Relation<Usuario>;

  @Column({ type: 'text' })
  detalle: string;

  @Column({ type: 'enum', enum: TIPOS_OBSERVACION, enumName: 'tipo_observacion', default: 'general' })
  tipo: TipoObservacion;

  @Column({ type: 'int', nullable: true })
  pagina: number | null;

  @Column({ type: 'jsonb', nullable: true })
  anclaje: AnclajeObservacion | null;

  /** Las observaciones bloqueantes impiden aprobar la etapa. */
  @Column({ type: 'boolean', default: true })
  bloqueante: boolean;

  @Column({
    type: 'enum',
    enum: ESTADOS_OBSERVACION,
    enumName: 'estado_observacion',
    default: 'abierta',
  })
  estado: EstadoObservacion;

  /** Respuesta del estudiante a la observación. */
  @Column({ type: 'text', default: '' })
  respuesta: string;

  @Column({ type: 'timestamptz', nullable: true })
  respondidaEn: Date | null;

  @Column({ type: 'uuid', nullable: true })
  resueltaPor: string | null;

  @ManyToOne(() => Usuario, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'resuelta_por' })
  resolutor: Relation<Usuario> | null;

  @Column({ type: 'timestamptz', nullable: true })
  resueltaEn: Date | null;
}
