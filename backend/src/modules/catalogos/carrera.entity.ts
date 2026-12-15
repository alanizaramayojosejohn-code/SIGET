import { Column, Entity, OneToMany, type Relation } from 'typeorm';
import { BaseEntity } from '../../database/base.entity.js';
import { MencionCarrera } from './mencion-carrera.entity.js';

/** Carrera de la facultad (p. ej. Ingeniería de Sistemas). Sus menciones son las que puede cursar un estudiante. */
@Entity('careers')
export class Carrera extends BaseEntity {
  @Column({ name: 'name', type: 'varchar', length: 120, unique: true })
  nombre: string;

  @Column({ name: 'active', type: 'boolean', default: true })
  activo: boolean;

  @OneToMany(() => MencionCarrera, (mencion) => mencion.carrera)
  menciones: Relation<MencionCarrera[]>;
}
