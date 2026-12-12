import { Column, Entity, JoinColumn, ManyToOne, type Relation } from 'typeorm';
import { BaseEntity } from '../../database/base.entity.js';
import { User } from '../usuarios/usuario.entity.js';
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
  page?: number;
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  /** Texto seleccionado o cita que contextualiza la observación. */
  quote?: string;
}

/** Observación del tutor o del jurado sobre una versión concreta de un documento. */
@Entity('advance_observations')
export class ObservacionAvance extends BaseEntity {
  @Column({ name: 'advance_id', type: 'uuid' })
  advanceId: string;

  @ManyToOne(() => AvanceDocumento, (a) => a.observations, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'advance_id' })
  advance: Relation<AvanceDocumento>;

  /** Copia del documento para consultas sin pasar por el avance. */
  @Column({ name: 'document_id', type: 'uuid' })
  documentId: string;

  @ManyToOne(() => DocumentoTesis, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'document_id' })
  document: Relation<DocumentoTesis>;

  @Column({ name: 'author_id', type: 'uuid' })
  authorId: string;

  @ManyToOne(() => User, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'author_id' })
  author: Relation<User>;

  @Column({ type: 'text' })
  detail: string;

  @Column({ type: 'enum', enum: TIPOS_OBSERVACION, enumName: 'observation_kind', default: 'general' })
  kind: TipoObservacion;

  @Column({ type: 'int', nullable: true })
  page: number | null;

  @Column({ type: 'jsonb', nullable: true })
  anchor: AnclajeObservacion | null;

  /** Las observaciones bloqueantes impiden aprobar la etapa. */
  @Column({ type: 'boolean', default: true })
  blocking: boolean;

  @Column({
    type: 'enum',
    enum: ESTADOS_OBSERVACION,
    enumName: 'observation_status',
    default: 'abierta',
  })
  status: EstadoObservacion;

  /** Respuesta del estudiante a la observación. */
  @Column({ type: 'text', default: '' })
  reply: string;

  @Column({ name: 'replied_at', type: 'timestamptz', nullable: true })
  repliedAt: Date | null;

  @Column({ name: 'resolved_by', type: 'uuid', nullable: true })
  resolvedBy: string | null;

  @ManyToOne(() => User, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'resolved_by' })
  resolver: Relation<User> | null;

  @Column({ name: 'resolved_at', type: 'timestamptz', nullable: true })
  resolvedAt: Date | null;
}
