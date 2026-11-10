import { Column, Entity } from 'typeorm';
import { BaseEntity } from '../database/base.entity.js';

/** Periodo académico (`2026-II`). Solo uno puede estar vigente. */
@Entity('academic_periods')
export class AcademicPeriod extends BaseEntity {
  @Column({ type: 'varchar', length: 8 })
  code: string;

  /** Fechas sin hora (`AAAA-MM-DD`). */
  @Column({ type: 'date' })
  startsOn: string;

  @Column({ type: 'date' })
  endsOn: string;

  @Column({ type: 'boolean', default: false })
  current: boolean;
}
