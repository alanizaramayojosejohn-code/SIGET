import { Column, Entity, JoinColumn, ManyToOne, OneToOne, type Relation } from 'typeorm';
import { EntidadBase } from '../../database/entidad-base.js';
import { Tesis } from '../tesis/tesis.entity.js';
import { Usuario } from '../usuarios/usuario.entity.js';
import {
  MODALIDADES_DEFENSA,
  RESULTADOS_DEFENSA,
  ESTADOS_DEFENSA,
  type ModalidadDefensa,
  type ResultadoDefensa,
  type EstadoDefensa,
} from './constantes.js';

/** Defensa de una tesis: fecha, lugar y modalidad. Cada tesis tiene una sola. */
@Entity('defensas')
export class Defensa extends EntidadBase {
  @Column({ type: 'uuid', unique: true })
  tesisId: string;

  @OneToOne(() => Tesis, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'tesis_id' })
  tesis: Relation<Tesis>;

  @Column({ type: 'timestamptz' })
  iniciaEn: Date;

  @Column({ type: 'enum', enum: MODALIDADES_DEFENSA, enumName: 'modalidad_defensa' })
  modalidad: ModalidadDefensa;

  /** Aula, auditorio o enlace de la sala virtual. */
  @Column({ type: 'varchar', length: 200 })
  lugar: string;

  @Column({ type: 'text', default: '' })
  anotacion: string;

  @Column({ type: 'enum', enum: ESTADOS_DEFENSA, enumName: 'estado_defensa', default: 'programada' })
  estado: EstadoDefensa;

  /** Cuántas veces se cambió la fecha/hora. El máximo lo valida el servicio. */
  @Column({ type: 'int', default: 0 })
  cantidadReprogramaciones: number;

  /** Cuándo se dio por realizada. */
  @Column({ type: 'timestamptz', nullable: true })
  realizadaEn: Date | null;

  /** Cuándo se cerró el acta. Con el acta cerrada ya no cambian las notas. */
  @Column({ type: 'timestamptz', nullable: true })
  cerradaEn: Date | null;

  /** Calificación final del tribunal (0–100); solo existe con el acta cerrada. */
  @Column({
    type: 'numeric',
    precision: 5,
    scale: 1,
    nullable: true,
    transformer: { to: (v: number | null) => v, from: (v: string | null) => (v === null ? null : Number(v)) },
  })
  notaFinal: number | null;

  @Column({ type: 'enum', enum: RESULTADOS_DEFENSA, enumName: 'resultado_defensa', nullable: true })
  resultado: ResultadoDefensa | null;

  /** Observaciones del tribunal sobre la defensa (opcional, máximo 500 caracteres). */
  @Column({ type: 'text', default: '' })
  observacionesFinales: string;

  /** Quién registró la calificación final. */
  @Column({ type: 'uuid', nullable: true })
  calificadaPor: string | null;

  @ManyToOne(() => Usuario, { onDelete: 'RESTRICT', nullable: true })
  @JoinColumn({ name: 'calificada_por' })
  calificador: Relation<Usuario> | null;

  @Column({ type: 'uuid' })
  programadaPor: string;

  @ManyToOne(() => Usuario, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'programada_por' })
  programador: Relation<Usuario>;
}
