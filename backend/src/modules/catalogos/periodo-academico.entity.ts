import { Column, Entity } from 'typeorm';
import { EntidadBase } from '../../database/entidad-base.js';

/** Periodo académico (`2026-II`). Solo uno puede estar vigente. */
@Entity('periodos_academicos')
export class PeriodoAcademico extends EntidadBase {
  @Column({ type: 'varchar', length: 8 })
  codigo: string;

  /** Fechas sin hora (`AAAA-MM-DD`). */
  @Column({ type: 'date' })
  iniciaEn: string;

  @Column({ type: 'date' })
  terminaEn: string;

  @Column({ type: 'boolean', default: false })
  vigente: boolean;
}
