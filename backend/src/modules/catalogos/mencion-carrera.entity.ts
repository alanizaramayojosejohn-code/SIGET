import { Column, Entity, JoinColumn, ManyToOne, type Relation } from 'typeorm';
import { EntidadBase } from '../../database/entidad-base.js';
import { Carrera } from './carrera.entity.js';

/** Mención de una carrera. El nombre es único dentro de su carrera. */
@Entity('menciones_carrera')
export class MencionCarrera extends EntidadBase {
  @Column({ type: 'uuid' })
  carreraId: string;

  @ManyToOne(() => Carrera, (carrera) => carrera.menciones, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'carrera_id' })
  carrera: Relation<Carrera>;

  @Column({ type: 'varchar', length: 120 })
  nombre: string;

  @Column({ type: 'boolean', default: true })
  activo: boolean;
}
