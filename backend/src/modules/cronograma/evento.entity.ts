import { Column, Entity, JoinColumn, ManyToOne, type Relation } from 'typeorm';
import { EntidadBase } from '../../database/entidad-base.js';
import { Tesis } from '../tesis/tesis.entity.js';
import { Usuario } from '../usuarios/usuario.entity.js';
import { TIPOS_EVENTO, type TipoEvento } from './constantes.js';

/**
 * - `reunion`: encuentro entre un docente y el estudiante de una tesis (`tesisId` obligatorio).
 * - `hito`: fecha del periodo visible para todos (`tesisId` vacío); lo gestiona coordinación.
 */
@Entity('eventos')
export class Evento extends EntidadBase {
  @Column({ type: 'enum', enum: TIPOS_EVENTO, enumName: 'tipo_evento' })
  tipo: TipoEvento;

  @Column({ type: 'varchar', length: 200 })
  titulo: string;

  @Column({ type: 'text', default: '' })
  detalle: string;

  @Column({ type: 'timestamptz' })
  iniciaEn: Date;

  @Column({ type: 'varchar', length: 200, nullable: true })
  lugar: string | null;

  @Column({ type: 'uuid', nullable: true })
  tesisId: string | null;

  @ManyToOne(() => Tesis, { onDelete: 'CASCADE', nullable: true })
  @JoinColumn({ name: 'tesis_id' })
  tesis: Relation<Tesis> | null;

  @Column({ type: 'uuid' })
  creadoPor: string;

  @ManyToOne(() => Usuario, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'creado_por' })
  creador: Relation<Usuario>;
}
