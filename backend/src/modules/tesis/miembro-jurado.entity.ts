import { Column, Entity, JoinColumn, ManyToOne, Unique, type Relation } from 'typeorm';
import { EntidadBase } from '../../database/entidad-base.js';
import { Usuario } from '../usuarios/usuario.entity.js';
import { Tesis } from './tesis.entity.js';

/** Miembro del tribunal designado para una tesis. Todos están al mismo nivel: no hay cargos. */
@Entity('miembros_jurado')
@Unique(['tesisId', 'juradoId'])
export class MiembroJurado extends EntidadBase {
  @Column({ type: 'uuid' })
  tesisId: string;

  @ManyToOne(() => Tesis, (t) => t.jurado, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'tesis_id' })
  tesis: Relation<Tesis>;

  @Column({ type: 'uuid' })
  juradoId: string;

  @ManyToOne(() => Usuario, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'jurado_id' })
  jurado: Relation<Usuario>;
}
