import 'reflect-metadata';
import { DataSource } from 'typeorm';
import { AssignmentMaterial } from '../assignments/assignment-material.entity.js';
import { Assignment } from '../assignments/assignment.entity.js';
import { Submission } from '../assignments/submission.entity.js';
import { Task } from '../assignments/task.entity.js';
import { AuditLog } from '../audit/audit-log.entity.js';
import { AuditSubscriber } from '../audit/audit.subscriber.js';
import { PeriodoAcademico } from '../catalogs/academic-period.entity.js';
import { LineaInvestigacion } from '../catalogs/research-line.entity.js';
import type { AppConfig } from '../config/env.js';
import { migrations } from '../database/migrations/index.js';
import { SnakeNamingStrategy } from '../database/snake-naming.strategy.js';
import { DefenseScore } from '../defenses/defense-score.entity.js';
import { Defense } from '../defenses/defense.entity.js';
import { EvaluationObservation } from '../evaluations/evaluation-observation.entity.js';
import { Evaluation } from '../evaluations/evaluation.entity.js';
import { Notification } from '../notifications/notification.entity.js';
import { NotificationsSubscriber } from '../notifications/notifications.subscriber.js';
import { ThesisReport } from '../reports/thesis-report.entity.js';
import { Observation } from '../reviews/observation.entity.js';
import { Review } from '../reviews/review.entity.js';
import { CalendarEvent } from '../schedule/event.entity.js';
import { MiembroJurado } from '../theses/jury-member.entity.js';
import { TesisTutor } from '../theses/thesis-tutor.entity.js';
import { Tesis } from '../theses/thesis.entity.js';
import { User } from '../users/user.entity.js';

/**
 * Entidades registradas explícitamente (antes las descubría `autoLoadEntities`).
 * Al mover una entidad a `modules/<x>/entities` solo hay que actualizar esta lista.
 */
const entities = [
  User,
  Tesis,
  TesisTutor,
  MiembroJurado,
  Assignment,
  Task,
  Submission,
  AssignmentMaterial,
  Review,
  Observation,
  CalendarEvent,
  ThesisReport,
  Evaluation,
  EvaluationObservation,
  Defense,
  DefenseScore,
  AuditLog,
  Notification,
  LineaInvestigacion,
  PeriodoAcademico,
];

/** Crea e inicializa el `DataSource` y registra los subscribers (auditoría y avisos). */
export async function createDataSource(config: AppConfig): Promise<DataSource> {
  const dataSource = new DataSource({
    type: 'postgres',
    url: config.DATABASE_URL,
    ssl: config.DATABASE_SSL ? { rejectUnauthorized: false } : false,
    entities,
    namingStrategy: new SnakeNamingStrategy(),
    // El esquema solo cambia mediante migraciones, nunca con `synchronize`.
    synchronize: false,
    migrations,
    migrationsRun: true,
  });

  await dataSource.initialize();

  // Igual que con Nest: se registran después de inicializar y se enganchan al DataSource.
  new AuditSubscriber(dataSource);
  new NotificationsSubscriber(dataSource);

  return dataSource;
}
