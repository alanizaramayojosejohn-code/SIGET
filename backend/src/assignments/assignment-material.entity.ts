import { Column, Entity, JoinColumn, ManyToOne, type Relation } from 'typeorm';
import { BaseEntity } from '../database/base.entity.js';
import type { MaterialKind } from './assignment.constants.js';
import { Assignment } from './assignment.entity.js';

/** Archivo de ayuda (guía, plantilla, imagen de ejemplo) que el docente adjunta a una entrega. */
@Entity('assignment_materials')
export class AssignmentMaterial extends BaseEntity {
  @Column({ name: 'assignment_id', type: 'uuid' })
  assignmentId: string;

  @ManyToOne(() => Assignment, (a) => a.materials, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'assignment_id' })
  assignment: Relation<Assignment>;

  @Column({ type: 'varchar', length: 255 })
  originalName: string;

  /** Clave en el almacenamiento; la genera el servidor, nunca el cliente. */
  @Column({ type: 'varchar', length: 300 })
  storageKey: string;

  @Column({ type: 'varchar', length: 100 })
  mimeType: string;

  @Column({ type: 'int' })
  sizeBytes: number;

  @Column({ type: 'varchar', length: 12 })
  kind: MaterialKind;
}
