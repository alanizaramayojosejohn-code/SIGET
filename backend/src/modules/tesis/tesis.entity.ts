import { Column, Entity, JoinColumn, ManyToOne, OneToMany, type Relation } from 'typeorm';
import { BaseEntity } from '../../database/base.entity.js';
import { DocumentoTesis } from '../documentos/documento.entity.js';
import { User } from '../usuarios/usuario.entity.js';
import { MODALIDADES_TESIS, ESTADOS_TESIS, type ModalidadTesis, type EstadoTesis } from './constantes.js';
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
  /** Descripción del tema que propone el estudiante. */
  @Column({ name: 'description', type: 'text', default: '' })
  descripcion: string;

  /** Motivo con el que el asesor observó el tema; vacío si no hay observación vigente. */
  @Column({ name: 'topic_feedback', type: 'text', default: '' })
  observacionTema: string;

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

  /** Documentos de etapa (perfil y proyecto): solo su estado, para saber en qué etapa va. */
  @OneToMany(() => DocumentoTesis, (d) => d.thesis)
  documentos: DocumentoTesis[];
}
