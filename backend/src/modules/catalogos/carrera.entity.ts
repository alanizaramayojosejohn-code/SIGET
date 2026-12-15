import { Column, Entity, OneToMany, type Relation } from 'typeorm';
import { EntidadBase } from '../../database/entidad-base.js';
import { MencionCarrera } from './mencion-carrera.entity.js';

/** Carrera de la facultad (p. ej. Ingeniería de Sistemas). Sus menciones son las que puede cursar un estudiante. */
@Entity('carreras')
export class Carrera extends EntidadBase {
  @Column({ type: 'varchar', length: 120, unique: true })
  nombre: string;

  @Column({ type: 'boolean', default: true })
  activo: boolean;

  @OneToMany(() => MencionCarrera, (mencion) => mencion.carrera)
  menciones: Relation<MencionCarrera[]>;
}
