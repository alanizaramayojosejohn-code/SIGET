import { Column, Entity } from 'typeorm';
import { BaseEntity } from '../../database/base.entity.js';

/** Línea de investigación de la escuela. Una desactivada ya no se ofrece para tesis nuevas. */
@Entity('research_lines')
export class LineaInvestigacion extends BaseEntity {
  @Column({ name: 'name', type: 'varchar', length: 120 })
  nombre: string;

  @Column({ name: 'active', type: 'boolean', default: true })
  activo: boolean;
}
