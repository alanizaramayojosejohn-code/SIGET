import { Column, Entity, JoinColumn, ManyToOne, OneToMany, Unique, type Relation } from 'typeorm';
import { AvanceDocumento } from '../documentos/avance.entity.js';
import { EntidadBase } from '../../database/entidad-base.js';
import { Tesis } from '../tesis/tesis.entity.js';
import { ESTADOS_TAREA, type EstadoTarea } from './constantes.js';
import { Asignacion } from './asignacion.entity.js';

/** La entrega programada para un estudiante concreto; sus archivos son avances del documento de etapa. */
@Entity('tareas')
@Unique(['asignacionId', 'tesisId'])
export class Tarea extends EntidadBase {
  @Column({ type: 'uuid' })
  asignacionId: string;

  @ManyToOne(() => Asignacion, (a) => a.tareas, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'asignacion_id' })
  asignacion: Relation<Asignacion>;

  @Column({ type: 'uuid' })
  tesisId: string;

  @ManyToOne(() => Tesis, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'tesis_id' })
  tesis: Relation<Tesis>;

  @Column({ type: 'enum', enum: ESTADOS_TAREA, enumName: 'estado_tarea', default: 'pendiente' })
  estado: EstadoTarea;

  /** Avances que el estudiante subió respondiendo a esta entrega. */
  @OneToMany(() => AvanceDocumento, (a) => a.tarea)
  avances: AvanceDocumento[];

}
