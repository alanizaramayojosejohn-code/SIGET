import { Column, Entity, JoinColumn, ManyToOne, Unique, type Relation } from 'typeorm';
import { BaseEntity } from '../../database/base.entity.js';
import { User } from '../usuarios/usuario.entity.js';
import { ROLES_JURADO, type RolJurado } from './constantes.js';
import { Tesis } from './tesis.entity.js';

/** Miembro del jurado designado para una tesis. Cada tesis tiene presidente, secretario y vocal. */
@Entity('jury_members')
@Unique(['tesisId', 'juradoId'])
@Unique(['tesisId', 'rol'])
export class MiembroJurado extends BaseEntity {
  @Column({ name: 'thesis_id', type: 'uuid' })
  tesisId: string;

  @ManyToOne(() => Tesis, (t) => t.jurado, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'thesis_id' })
  tesis: Relation<Tesis>;

  @Column({ name: 'juror_id', type: 'uuid' })
  juradoId: string;

  @ManyToOne(() => User, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'juror_id' })
  jurado: Relation<User>;

  @Column({ name: 'role', type: 'enum', enum: ROLES_JURADO, enumName: 'jury_role' })
  rol: RolJurado;
}
