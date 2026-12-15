import { Column, Entity, JoinColumn, ManyToOne, type Relation } from 'typeorm';
import { EntidadBase } from '../../database/entidad-base.js';
import type { TipoMaterial } from './constantes.js';
import { Asignacion } from './asignacion.entity.js';

/** Archivo de ayuda (guía, plantilla, imagen de ejemplo) que el docente adjunta a una entrega. */
@Entity('materiales_asignacion')
export class MaterialAsignacion extends EntidadBase {
  @Column({ type: 'uuid' })
  asignacionId: string;

  @ManyToOne(() => Asignacion, (a) => a.materiales, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'asignacion_id' })
  asignacion: Relation<Asignacion>;

  @Column({ type: 'varchar', length: 255 })
  nombreOriginal: string;

  /** Clave en el almacenamiento; la genera el servidor, nunca el cliente. */
  @Column({ type: 'varchar', length: 300 })
  claveAlmacenamiento: string;

  @Column({ type: 'varchar', length: 100 })
  tipoMime: string;

  @Column({ type: 'int' })
  tamanoBytes: number;

  @Column({ type: 'varchar', length: 12 })
  tipo: TipoMaterial;
}
