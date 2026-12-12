import { Column, Entity, JoinColumn, ManyToOne, OneToMany, type Relation } from 'typeorm';
import { BaseEntity } from '../../database/base.entity.js';
import { User } from '../usuarios/usuario.entity.js';
import { MODALIDADES_TESIS, ESTADOS_TESIS, type ModalidadTesis, type EstadoTesis } from './constantes.js';
import { ThesisReport } from '../reportes/informe-tesis.entity.js';
import { MiembroJurado } from './miembro-jurado.entity.js';
import { TesisTutor } from './tesis-tutor.entity.js';

@Entity('theses')
export class Tesis extends BaseEntity {
  /** Código de expediente, p. ej. EXP-2026-0191. */
  @Column({ name: 'code', type: 'varchar', length: 20, unique: true })
  codigo: string;

  @Column({ name: 'title', type: 'varchar', length: 500 })
  titulo: string;

  /** Línea de investigación. */
  @Column({ name: 'line', type: 'varchar', length: 120 })
  linea: string;

  @Column({ name: 'modality', type: 'enum', enum: MODALIDADES_TESIS, enumName: 'thesis_modality' })
  modalidad: ModalidadTesis;

  @Column({ name: 'status', type: 'enum', enum: ESTADOS_TESIS, enumName: 'thesis_status', default: 'propuesta' })
  estado: EstadoTesis;

  /** Periodo académico, p. ej. 2026-II. */
  @Column({ name: 'period', type: 'varchar', length: 10 })
  periodo: string;

  /** Un estudiante tiene una sola tesis. */
  @Column({ name: 'student_id', type: 'uuid', unique: true })
  estudianteId: string;

  @ManyToOne(() => User, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'student_id' })
  estudiante: Relation<User>;

  @OneToMany(() => TesisTutor, (t) => t.tesis)
  tutores: TesisTutor[];

  @OneToMany(() => MiembroJurado, (j) => j.tesis)
  jurado: MiembroJurado[];

  @OneToMany(() => ThesisReport, (r) => r.thesis)
  informes: ThesisReport[];
}
