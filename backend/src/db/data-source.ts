import 'reflect-metadata';
import { DataSource } from 'typeorm';
import { AssignmentMaterial } from '../modules/asignaciones/material-asignacion.entity.js';
import { Assignment } from '../modules/asignaciones/asignacion.entity.js';
import { AvanceDocumento } from '../modules/documentos/avance.entity.js';
import { ObservacionAvance } from '../modules/documentos/observacion-avance.entity.js';
import { DictamenDocumento } from '../modules/documentos/dictamen.entity.js';
import { DocumentoTesis } from '../modules/documentos/documento.entity.js';
import { Submission } from '../modules/asignaciones/entrega.entity.js';
import { Task } from '../modules/asignaciones/tarea.entity.js';
import { AuditLog } from '../modules/auditoria/registro-auditoria.entity.js';
import { AuditSubscriber } from '../modules/auditoria/auditoria.subscriber.js';
import { PeriodoAcademico } from '../modules/catalogos/periodo-academico.entity.js';
import { LineaInvestigacion } from '../modules/catalogos/linea-investigacion.entity.js';
import type { AppConfig } from '../config/env.js';
import { migrations } from '../database/migrations/index.js';
import { SnakeNamingStrategy } from '../database/snake-naming.strategy.js';
import { DefenseScore } from '../modules/defensas/puntaje-defensa.entity.js';
import { Defense } from '../modules/defensas/defensa.entity.js';
import { EvaluationObservation } from '../modules/evaluaciones/observacion-evaluacion.entity.js';
import { Evaluation } from '../modules/evaluaciones/evaluacion.entity.js';
import { Notification } from '../modules/notificaciones/notificacion.entity.js';
import { NotificationsSubscriber } from '../modules/notificaciones/notificaciones.subscriber.js';
import { ThesisReport } from '../modules/reportes/informe-tesis.entity.js';
import { Observation } from '../modules/revisiones/observacion.entity.js';
import { Review } from '../modules/revisiones/revision.entity.js';
import { CalendarEvent } from '../modules/cronograma/evento.entity.js';
import { MiembroJurado } from '../modules/tesis/miembro-jurado.entity.js';
import { TesisTutor } from '../modules/tesis/tesis-tutor.entity.js';
import { Tesis } from '../modules/tesis/tesis.entity.js';
import { StudentAdvisor } from '../modules/usuarios/asesoria-estudiante.entity.js';
import { User } from '../modules/usuarios/usuario.entity.js';

/**
 * Entidades registradas explícitamente (antes las descubría `autoLoadEntities`).
 */
const entities = [
  User,
  Tesis,
  TesisTutor,
  StudentAdvisor,
  MiembroJurado,
  Assignment,
  Task,
  Submission,
  AssignmentMaterial,
  Review,
  Observation,
  DocumentoTesis,
  AvanceDocumento,
  ObservacionAvance,
  DictamenDocumento,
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
