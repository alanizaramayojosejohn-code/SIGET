import { Router } from 'express';
import type { DataSource } from 'typeorm';
import { PeriodoAcademico } from './catalogs/academic-period.entity.js';
import { LineaInvestigacion } from './catalogs/research-line.entity.js';
import type { AppConfig } from './config/env.js';
import type { AccountProvisioner } from './core/auth/account-provisioner.js';
import type { TokenVerifier } from './core/auth/token-verifier.js';
import { AuthController } from './modules/auth/auth.controller.js';
import { AuthService } from './modules/auth/auth.service.js';
import { CatalogosController } from './modules/catalogos/catalogos.controller.js';
import { CatalogosService } from './modules/catalogos/catalogos.service.js';
import { DefensasController } from './modules/defensas/defensas.controller.js';
import { DefensasService } from './modules/defensas/defensas.service.js';
import { Defensa } from './modules/defensas/entities/defensa.entity.js';
import { AuditoriaController } from './modules/auditoria/auditoria.controller.js';
import { AuditoriaService } from './modules/auditoria/auditoria.service.js';
import { CronogramaController } from './modules/cronograma/cronograma.controller.js';
import { CronogramaService } from './modules/cronograma/cronograma.service.js';
import { EvaluacionesController } from './modules/evaluaciones/evaluaciones.controller.js';
import { EvaluacionesService } from './modules/evaluaciones/evaluaciones.service.js';
import { ImportacionesController } from './modules/importaciones/importaciones.controller.js';
import { ImportacionesService } from './modules/importaciones/importaciones.service.js';
import { ReportesController } from './modules/reportes/reportes.controller.js';
import { ReportesService } from './modules/reportes/reportes.service.js';
import { SaludController } from './modules/salud/salud.controller.js';
import { NotificacionesController } from './modules/notificaciones/notificaciones.controller.js';
import { NotificacionesService } from './modules/notificaciones/notificaciones.service.js';
import type { AlmacenamientoArchivos } from './modules/almacenamiento/almacenamiento-archivos.js';
import { AlmacenamientoDiscoLocal } from './modules/almacenamiento/almacenamiento-disco-local.js';
import { AsignacionesController } from './modules/asignaciones/asignaciones.controller.js';
import { AsignacionesService } from './modules/asignaciones/asignaciones.service.js';
import { Asignacion } from './modules/asignaciones/entities/asignacion.entity.js';
import { Tarea } from './modules/asignaciones/entities/tarea.entity.js';
import { TareasController } from './modules/asignaciones/tareas.controller.js';
import { TareasService } from './modules/asignaciones/tareas.service.js';
import { Observacion } from './modules/revisiones/entities/observacion.entity.js';
import { RevisionesController } from './modules/revisiones/revisiones.controller.js';
import { RevisionesService } from './modules/revisiones/revisiones.service.js';
import { AsesoresController } from './modules/tesis/asesores.controller.js';
import { JuradoService } from './modules/tesis/jurado.service.js';
import { TesisController } from './modules/tesis/tesis.controller.js';
import { TesisService } from './modules/tesis/tesis.service.js';
import { UsuariosController } from './modules/usuarios/usuarios.controller.js';
import { UsuariosService } from './modules/usuarios/usuarios.service.js';
import { AuditLog } from './audit/audit-log.entity.js';
import { Evaluation } from './evaluations/evaluation.entity.js';
import { Notification } from './notifications/notification.entity.js';
import { ThesisReport } from './reports/thesis-report.entity.js';
import { CalendarEvent } from './schedule/event.entity.js';
import { MiembroJurado } from './theses/jury-member.entity.js';
import { TesisTutor } from './theses/thesis-tutor.entity.js';
import { Tesis } from './theses/thesis.entity.js';
import { User } from './users/user.entity.js';

export interface ContainerDeps {
  config: AppConfig;
  db: DataSource;
  verifier: TokenVerifier;
  accounts: AccountProvisioner;
}

export interface Container {
  api: Router;
  usuarios: UsuariosService;
  almacenamiento: AlmacenamientoArchivos;
}

/**
 * Composition root: instancia repositorios y servicios una sola vez y monta los
 * routers. Aquí se sustituye el sistema de módulos/DI de Nest.
 */
export function buildContainer(deps: ContainerDeps): Container {
  const usuarios = new UsuariosService(deps.db.getRepository(User), deps.config);
  const almacenamiento = new AlmacenamientoDiscoLocal(deps.config);
  const auth = new AuthService(usuarios, deps.accounts);
  const authDeps = { verifier: deps.verifier, usuarios, config: deps.config };

  const catalogos = new CatalogosService(
    deps.db.getRepository(LineaInvestigacion),
    deps.db.getRepository(PeriodoAcademico),
    deps.db.getRepository(Tesis),
    deps.db,
  );
  const notificaciones = new NotificacionesService(deps.db.getRepository(Notification));
  const tesis = new TesisService(
    deps.db.getRepository(Tesis),
    deps.db.getRepository(TesisTutor),
    deps.db.getRepository(User),
    deps.db,
    deps.config,
  );
  const jurado = new JuradoService(
    deps.db.getRepository(Tesis),
    deps.db.getRepository(User),
    deps.db.getRepository(TesisTutor),
    deps.db,
    tesis,
  );
  const asignaciones = new AsignacionesService(
    deps.db.getRepository(Asignacion),
    deps.db.getRepository(Tesis),
    deps.db.getRepository(TesisTutor),
    deps.db,
    almacenamiento,
  );
  const tareas = new TareasService(
    deps.db.getRepository(Tarea),
    deps.db.getRepository(TesisTutor),
    deps.db,
    almacenamiento,
  );
  const revisiones = new RevisionesService(
    deps.db.getRepository(Tarea),
    deps.db.getRepository(Observacion),
    deps.db,
    tareas,
  );
  const defensas = new DefensasService(
    deps.db.getRepository(Defensa),
    deps.db.getRepository(Tesis),
    deps.db,
    tesis,
  );
  const importaciones = new ImportacionesService(
    deps.db.getRepository(User),
    deps.db.getRepository(TesisTutor),
    tesis,
    deps.accounts,
    deps.config,
  );
  const reportes = new ReportesService(
    deps.db.getRepository(ThesisReport),
    deps.db,
    almacenamiento,
    tesis,
  );
  const auditoria = new AuditoriaService(deps.db.getRepository(AuditLog), tesis);
  const evaluaciones = new EvaluacionesService(
    deps.db.getRepository(Evaluation),
    deps.db.getRepository(MiembroJurado),
    deps.db.getRepository(ThesisReport),
    deps.db,
    tesis,
  );
  const cronograma = new CronogramaService(
    deps.db.getRepository(CalendarEvent),
    deps.db.getRepository(Tarea),
    deps.db.getRepository(Asignacion),
    deps.db.getRepository(Defensa),
    deps.db.getRepository(Tesis),
    deps.db.getRepository(TesisTutor),
  );

  const api = Router();
  api.use('/health', new SaludController(deps.db).router);
  api.use('/auth', new AuthController(auth, authDeps).router);
  api.use('/users', new UsuariosController(usuarios, authDeps).router);
  api.use('/catalogs', new CatalogosController(catalogos, authDeps).router);
  api.use('/notifications', new NotificacionesController(notificaciones, authDeps).router);
  api.use('/theses', new TesisController(tesis, jurado, authDeps).router);
  api.use('/advisors', new AsesoresController(tesis, authDeps).router);
  api.use('/assignments', new AsignacionesController(asignaciones, authDeps).router);
  api.use('/tasks', new TareasController(tareas, authDeps).router);

  const revisionesController = new RevisionesController(revisiones, authDeps);
  api.use('/tasks', revisionesController.routerTareas);
  api.use('/observations', revisionesController.routerObservaciones);
  api.use('/defenses', new DefensasController(defensas, authDeps).router);
  api.use('/imports', new ImportacionesController(importaciones, authDeps).router);
  api.use('/theses', new ReportesController(reportes, authDeps).router);
  const auditoriaController = new AuditoriaController(auditoria, authDeps);
  api.use('/audit', auditoriaController.router);
  api.use('/theses', auditoriaController.routerTesis);

  const evaluacionesController = new EvaluacionesController(evaluaciones, authDeps);
  api.use('/rubric', evaluacionesController.routerRubrica);
  api.use('/evaluations', evaluacionesController.routerEvaluaciones);
  api.use('/theses', evaluacionesController.routerTesis);

  const cronogramaController = new CronogramaController(cronograma, authDeps);
  api.use('/schedule', cronogramaController.router);
  api.use('/events', cronogramaController.routerEventos);

  return { api, usuarios, almacenamiento };
}
