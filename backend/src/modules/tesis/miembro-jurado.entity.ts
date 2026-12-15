import { Column, Entity, JoinColumn, ManyToOne, Unique, type Relation } from 'typeorm';
import { BaseEntity } from '../../database/base.entity.js';
import { User } from '../usuarios/usuario.entity.js';
import { Tesis } from './tesis.entity.js';

/** Miembro del tribunal designado para una tesis. Todos están al mismo nivel: no hay cargos. */
@Entity('jury_members')
@Unique(['tesisId', 'juradoId'])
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
}
