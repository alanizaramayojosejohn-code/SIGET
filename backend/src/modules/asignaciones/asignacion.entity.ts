import { Column, Entity, JoinColumn, ManyToOne, OneToMany, type Relation } from 'typeorm';
import { EntidadBase } from '../../database/entidad-base.js';
import { Usuario } from '../usuarios/usuario.entity.js';
import { MaterialAsignacion } from './material-asignacion.entity.js';
import { Tarea } from './tarea.entity.js';

/** Entrega que un docente crea y asigna a uno o varios estudiantes. */
@Entity('asignaciones')
export class Asignacion extends EntidadBase {
  @Column({ type: 'varchar', length: 200 })
  titulo: string;

  @Column({ type: 'text', default: '' })
  descripcion: string;

  @Column({ type: 'timestamptz' })
  venceEn: Date;

  @Column({ type: 'uuid' })
  creadoPor: string;

  @ManyToOne(() => Usuario, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'creado_por' })
  creador: Relation<Usuario>;

  @OneToMany(() => Tarea, (t) => t.asignacion)
  tareas: Tarea[];

  @OneToMany(() => MaterialAsignacion, (m) => m.asignacion)
  materiales: MaterialAsignacion[];
}
