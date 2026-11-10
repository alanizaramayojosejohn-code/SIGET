import { Column, Entity } from 'typeorm';
import { BaseEntity } from '../database/base.entity.js';

/** Línea de investigación de la escuela. Una desactivada ya no se ofrece para tesis nuevas. */
@Entity('research_lines')
export class ResearchLine extends BaseEntity {
  @Column({ type: 'varchar', length: 120 })
  name: string;

  @Column({ type: 'boolean', default: true })
  active: boolean;
}
