import { Column, Entity, JoinColumn, ManyToOne, type Relation } from 'typeorm';
import { BaseEntity } from '../database/base.entity.js';
import { Thesis } from '../theses/thesis.entity.js';
import { User } from '../users/user.entity.js';
import { EVENT_KINDS, type EventKind } from './event.constants.js';

/**
 * - `reunion`: encuentro entre un docente y el estudiante de una tesis (`thesisId` obligatorio).
 * - `hito`: fecha del periodo visible para todos (`thesisId` vacío); lo gestiona coordinación.
 */
@Entity('events')
export class CalendarEvent extends BaseEntity {
  @Column({ type: 'enum', enum: EVENT_KINDS, enumName: 'event_kind' })
  kind: EventKind;

  @Column({ type: 'varchar', length: 200 })
  title: string;

  @Column({ type: 'text', default: '' })
  detail: string;

  @Column({ type: 'timestamptz' })
  startsAt: Date;

  @Column({ type: 'varchar', length: 200, nullable: true })
  location: string | null;

  @Column({ name: 'thesis_id', type: 'uuid', nullable: true })
  thesisId: string | null;

  @ManyToOne(() => Thesis, { onDelete: 'CASCADE', nullable: true })
  @JoinColumn({ name: 'thesis_id' })
  thesis: Relation<Thesis> | null;

  @Column({ name: 'created_by', type: 'uuid' })
  createdBy: string;

  @ManyToOne(() => User, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'created_by' })
  creator: Relation<User>;
}
