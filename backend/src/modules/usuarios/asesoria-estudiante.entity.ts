import { Column, Entity, JoinColumn, ManyToOne, Unique, type Relation } from 'typeorm';
import { EntidadBase } from '../../database/entidad-base.js';
import { ROLES_TUTOR, type RolTutor } from '../tesis/constantes.js';
import { Usuario } from './usuario.entity.js';

/**
 * Tutor/asesor reservado para un estudiante que todavía no tiene una tesis registrada.
 * Al crearse la tesis, estas filas se trasladan a `thesis_tutors`.
 */
@Entity('asesorias_estudiante')
@Unique(['estudianteId', 'tutorId'])
export class AsesoriaEstudiante extends EntidadBase {
  @Column({ type: 'uuid' })
  estudianteId: string;

  @ManyToOne(() => Usuario, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'estudiante_id' })
  estudiante: Relation<Usuario>;

  @Column({ type: 'uuid' })
  tutorId: string;

  @ManyToOne(() => Usuario, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'tutor_id' })
  tutor: Relation<Usuario>;

  @Column({ type: 'enum', enum: ROLES_TUTOR, enumName: 'rol_tutor', default: 'asesor' })
  rol: RolTutor;
}
