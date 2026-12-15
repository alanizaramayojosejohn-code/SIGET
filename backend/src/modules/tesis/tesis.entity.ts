import { Column, Entity, JoinColumn, ManyToOne, OneToMany, type Relation } from 'typeorm';
import { EntidadBase } from '../../database/entidad-base.js';
import { DocumentoTesis } from '../documentos/documento.entity.js';
import { Usuario } from '../usuarios/usuario.entity.js';
import { MODALIDADES_TESIS, ESTADOS_TESIS, type ModalidadTesis, type EstadoTesis } from './constantes.js';
import { MiembroJurado } from './miembro-jurado.entity.js';
import { TesisTutor } from './tesis-tutor.entity.js';

@Entity('tesis')
export class Tesis extends EntidadBase {
  /** Código de expediente, p. ej. EXP-2026-0191. */
  @Column({ type: 'varchar', length: 20, unique: true })
  codigo: string;

  @Column({ type: 'varchar', length: 500 })
  titulo: string;

  /** Línea de investigación. */
  /** Descripción del tema que propone el estudiante. */
  @Column({ type: 'text', default: '' })
  descripcion: string;

  /** Motivo con el que el asesor observó el tema; vacío si no hay observación vigente. */
  @Column({ type: 'text', default: '' })
  observacionTema: string;

  @Column({ type: 'varchar', length: 120 })
  linea: string;

  @Column({ type: 'enum', enum: MODALIDADES_TESIS, enumName: 'modalidad_tesis' })
  modalidad: ModalidadTesis;

  @Column({ type: 'enum', enum: ESTADOS_TESIS, enumName: 'estado_tesis', default: 'propuesta' })
  estado: EstadoTesis;

  /** Periodo académico, p. ej. 2026-II. */
  @Column({ type: 'varchar', length: 10 })
  periodo: string;

  /** Un estudiante tiene una sola tesis. */
  @Column({ type: 'uuid', unique: true })
  estudianteId: string;

  @ManyToOne(() => Usuario, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'estudiante_id' })
  estudiante: Relation<Usuario>;

  @OneToMany(() => TesisTutor, (t) => t.tesis)
  tutores: TesisTutor[];

  @OneToMany(() => MiembroJurado, (j) => j.tesis)
  jurado: MiembroJurado[];

  /** Documentos de etapa (perfil y proyecto): solo su estado, para saber en qué etapa va. */
  @OneToMany(() => DocumentoTesis, (d) => d.tesis)
  documentos: DocumentoTesis[];
}
