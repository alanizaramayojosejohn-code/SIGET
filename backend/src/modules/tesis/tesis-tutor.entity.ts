import { Column, Entity, JoinColumn, ManyToOne, Unique, type Relation } from 'typeorm';
import { EntidadBase } from '../../database/entidad-base.js';
import { Usuario } from '../usuarios/usuario.entity.js';
import { ROLES_TUTOR, type RolTutor } from './constantes.js';
import { Tesis } from './tesis.entity.js';

@Entity('tesis_tutores')
@Unique(['tesisId', 'tutorId'])
export class TesisTutor extends EntidadBase {
  @Column({ type: 'uuid' })
  tesisId: string;

  @ManyToOne(() => Tesis, (t) => t.tutores, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'tesis_id' })
  tesis: Relation<Tesis>;

  @Column({ type: 'uuid' })
  tutorId: string;

  @ManyToOne(() => Usuario, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'tutor_id' })
  tutor: Relation<Usuario>;

  @Column({ type: 'enum', enum: ROLES_TUTOR, enumName: 'rol_tutor' })
  rol: RolTutor;
}
