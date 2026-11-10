import { Column, Entity, JoinColumn, ManyToOne, OneToMany, type Relation } from 'typeorm';
import { BaseEntity } from '../database/base.entity.js';
import { User } from '../users/user.entity.js';
import { THESIS_MODALITIES, THESIS_STATUSES, type ThesisModality, type ThesisStatus } from './thesis.constants.js';
import { ThesisReport } from '../reports/thesis-report.entity.js';
import { JuryMember } from './jury-member.entity.js';
import { ThesisTutor } from './thesis-tutor.entity.js';

@Entity('theses')
export class Thesis extends BaseEntity {
  /** Código de expediente, p. ej. EXP-2026-0191. */
  @Column({ type: 'varchar', length: 20, unique: true })
  code: string;

  @Column({ type: 'varchar', length: 500 })
  title: string;

  /** Línea de investigación. */
  @Column({ type: 'varchar', length: 120 })
  line: string;

  @Column({ type: 'enum', enum: THESIS_MODALITIES, enumName: 'thesis_modality' })
  modality: ThesisModality;

  @Column({ type: 'enum', enum: THESIS_STATUSES, enumName: 'thesis_status', default: 'propuesta' })
  status: ThesisStatus;

  /** Periodo académico, p. ej. 2026-II. */
  @Column({ type: 'varchar', length: 10 })
  period: string;

  /** Un estudiante tiene una sola tesis. */
  @Column({ name: 'student_id', type: 'uuid', unique: true })
  studentId: string;

  @ManyToOne(() => User, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'student_id' })
  student: Relation<User>;

  @OneToMany(() => ThesisTutor, (t) => t.thesis)
  tutors: ThesisTutor[];

  @OneToMany(() => JuryMember, (j) => j.thesis)
  jury: JuryMember[];

  @OneToMany(() => ThesisReport, (r) => r.thesis)
  reports: ThesisReport[];
}
