import 'reflect-metadata';
import { DataSource } from 'typeorm';
import { MaterialAsignacion } from '../modules/asignaciones/material-asignacion.entity.js';
import { Asignacion } from '../modules/asignaciones/asignacion.entity.js';
import { AvanceDocumento } from '../modules/documentos/avance.entity.js';
import { ObservacionAvance } from '../modules/documentos/observacion-avance.entity.js';
import { EnvioFormal } from '../modules/documentos/envio.entity.js';
import { VotoEnvio } from '../modules/documentos/voto-envio.entity.js';
import { DocumentoTesis } from '../modules/documentos/documento.entity.js';
import { Tarea } from '../modules/asignaciones/tarea.entity.js';
import { RegistroAuditoria } from '../modules/auditoria/registro-auditoria.entity.js';
import { AuditoriaSubscriber } from '../modules/auditoria/auditoria.subscriber.js';
import { PeriodoAcademico } from '../modules/catalogos/periodo-academico.entity.js';
import { LineaInvestigacion } from '../modules/catalogos/linea-investigacion.entity.js';
import { Carrera } from '../modules/catalogos/carrera.entity.js';
import { MencionCarrera } from '../modules/catalogos/mencion-carrera.entity.js';
import type { ConfigApp } from '../config/entorno.js';
import { migrations } from '../database/migrations/index.js';
import { EstrategiaNombresSnake } from '../database/estrategia-nombres-snake.js';
import { Defensa } from '../modules/defensas/defensa.entity.js';
import { Notificacion } from '../modules/notificaciones/notificacion.entity.js';
import { NotificacionesSubscriber } from '../modules/notificaciones/notificaciones.subscriber.js';
import { Evento } from '../modules/cronograma/evento.entity.js';
import { MiembroJurado } from '../modules/tesis/miembro-jurado.entity.js';
import { TesisTutor } from '../modules/tesis/tesis-tutor.entity.js';
import { Tesis } from '../modules/tesis/tesis.entity.js';
import { AsesoriaEstudiante } from '../modules/usuarios/asesoria-estudiante.entity.js';
import { Usuario } from '../modules/usuarios/usuario.entity.js';

/**
 * Entidades registradas explícitamente (antes las descubría `autoLoadEntities`).
 */
const entities = [
  Usuario,
  Tesis,
  TesisTutor,
  AsesoriaEstudiante,
  MiembroJurado,
  Asignacion,
  Tarea,
  MaterialAsignacion,
  DocumentoTesis,
  AvanceDocumento,
  ObservacionAvance,
  EnvioFormal,
  VotoEnvio,
  Evento,
  Defensa,
  RegistroAuditoria,
  Notificacion,
  LineaInvestigacion,
  Carrera,
  MencionCarrera,
  PeriodoAcademico,
];

/** Crea e inicializa el `DataSource` y registra los subscribers (auditoría y avisos). */
export async function crearDataSource(config: ConfigApp): Promise<DataSource> {
  const dataSource = new DataSource({
    type: 'postgres',
    url: config.DATABASE_URL,
    ssl: config.DATABASE_SSL ? { rejectUnauthorized: false } : false,
    entities,
    namingStrategy: new EstrategiaNombresSnake(),
    // El esquema solo cambia mediante migraciones, nunca con `synchronize`.
    synchronize: false,
    migrations,
    migrationsRun: true,
  });

  await dataSource.initialize();

  // Igual que con Nest: se registran después de inicializar y se enganchan al DataSource.
  new AuditoriaSubscriber(dataSource);
  new NotificacionesSubscriber(dataSource);

  return dataSource;
}
