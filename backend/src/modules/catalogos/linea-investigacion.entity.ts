import { Column, Entity } from 'typeorm';
import { EntidadBase } from '../../database/entidad-base.js';

/** Línea de investigación de la escuela. Una desactivada ya no se ofrece para tesis nuevas. */
@Entity('lineas_investigacion')
export class LineaInvestigacion extends EntidadBase {
  @Column({ type: 'varchar', length: 120 })
  nombre: string;

  @Column({ type: 'boolean', default: true })
  activo: boolean;
}
