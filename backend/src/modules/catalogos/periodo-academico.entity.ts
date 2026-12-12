import { Column, Entity } from 'typeorm';
import { BaseEntity } from '../../database/base.entity.js';

/** Periodo académico (`2026-II`). Solo uno puede estar vigente. */
@Entity('academic_periods')
export class PeriodoAcademico extends BaseEntity {
  @Column({ name: 'code', type: 'varchar', length: 8 })
  codigo: string;

  /** Fechas sin hora (`AAAA-MM-DD`). */
  @Column({ name: 'starts_on', type: 'date' })
  iniciaEn: string;

  @Column({ name: 'ends_on', type: 'date' })
  terminaEn: string;

  @Column({ name: 'current', type: 'boolean', default: false })
  vigente: boolean;
}
