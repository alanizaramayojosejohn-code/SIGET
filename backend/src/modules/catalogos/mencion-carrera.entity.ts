import { Column, Entity, JoinColumn, ManyToOne, type Relation } from 'typeorm';
import { BaseEntity } from '../../database/base.entity.js';
import { Carrera } from './carrera.entity.js';

/** Mención de una carrera. El nombre es único dentro de su carrera. */
@Entity('career_mentions')
export class MencionCarrera extends BaseEntity {
  @Column({ name: 'career_id', type: 'uuid' })
  carreraId: string;

  @ManyToOne(() => Carrera, (carrera) => carrera.menciones, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'career_id' })
  carrera: Relation<Carrera>;

  @Column({ name: 'name', type: 'varchar', length: 120 })
  nombre: string;

  @Column({ name: 'active', type: 'boolean', default: true })
  activo: boolean;
}
