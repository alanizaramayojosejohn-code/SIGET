import { Router } from 'express';
import type { DataSource } from 'typeorm';
import type { AppConfig } from './config/env.js';
import type { AccountProvisioner } from './core/auth/account-provisioner.js';
import type { TokenVerifier } from './core/auth/token-verifier.js';
import { AuthController } from './modules/auth/auth.controller.js';
import { AuthService } from './modules/auth/auth.service.js';
import { CatalogosController } from './modules/catalogos/catalogos.controller.js';
import { CatalogosRepository } from './modules/catalogos/catalogos.repository.js';
import { CatalogosService } from './modules/catalogos/catalogos.service.js';
import { DefensasController } from './modules/defensas/defensas.controller.js';
import { DefensasRepository } from './modules/defensas/defensas.repository.js';
import { DefensasService } from './modules/defensas/defensas.service.js';
import { DocumentosController } from './modules/documentos/documentos.controller.js';
import { DocumentosRepository } from './modules/documentos/documentos.repository.js';
import { DocumentosService } from './modules/documentos/documentos.service.js';
import { AuditoriaController } from './modules/auditoria/auditoria.controller.js';
import { AuditoriaRepository } from './modules/auditoria/auditoria.repository.js';
import { AuditoriaService } from './modules/auditoria/auditoria.service.js';
import { CronogramaController } from './modules/cronograma/cronograma.controller.js';
import { CronogramaRepository } from './modules/cronograma/cronograma.repository.js';
import { CronogramaService } from './modules/cronograma/cronograma.service.js';
import { ImportacionesController } from './modules/importaciones/importaciones.controller.js';
import { ImportacionesService } from './modules/importaciones/importaciones.service.js';
import { SaludController } from './modules/salud/salud.controller.js';
import { NotificacionesController } from './modules/notificaciones/notificaciones.controller.js';
import { NotificacionesRepository } from './modules/notificaciones/notificaciones.repository.js';
import { NotificacionesService } from './modules/notificaciones/notificaciones.service.js';
import type { AlmacenamientoArchivos } from './modules/almacenamiento/almacenamiento-archivos.js';
import { AlmacenamientoDiscoLocal } from './modules/almacenamiento/almacenamiento-disco-local.js';
import { AsignacionesController } from './modules/asignaciones/asignaciones.controller.js';
import { AsignacionesRepository } from './modules/asignaciones/asignaciones.repository.js';
import { AsignacionesService } from './modules/asignaciones/asignaciones.service.js';
import { TareasController } from './modules/asignaciones/tareas.controller.js';
import { TareasService } from './modules/asignaciones/tareas.service.js';
import { AsesoresController } from './modules/tesis/asesores.controller.js';
import { JuradoService } from './modules/tesis/jurado.service.js';
import { TesisController } from './modules/tesis/tesis.controller.js';
import { TesisRepository } from './modules/tesis/tesis.repository.js';
import { TesisService } from './modules/tesis/tesis.service.js';
import { UsuariosController } from './modules/usuarios/usuarios.controller.js';
import { UsuariosRepository } from './modules/usuarios/usuarios.repository.js';
import { UsuariosService } from './modules/usuarios/usuarios.service.js';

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
  const usuariosRepository = new UsuariosRepository(deps.db);
  const usuarios = new UsuariosService(usuariosRepository, deps.config, new CatalogosRepository(deps.db));
  const almacenamiento = new AlmacenamientoDiscoLocal(deps.config);
  const auth = new AuthService(usuarios, deps.accounts);
  const authDeps = { verifier: deps.verifier, usuarios, config: deps.config };

  const notificaciones = new NotificacionesService(new NotificacionesRepository(deps.db));
  const tesisRepository = new TesisRepository(deps.db);
  const tesis = new TesisService(tesisRepository, usuariosRepository, deps.config);
  const jurado = new JuradoService(tesisRepository, usuariosRepository, tesis);
  const catalogos = new CatalogosService(new CatalogosRepository(deps.db), tesisRepository);
  const asignacionesRepository = new AsignacionesRepository(deps.db);
  const asignaciones = new AsignacionesService(asignacionesRepository, tesisRepository, almacenamiento);
  const tareas = new TareasService(asignacionesRepository, tesisRepository, almacenamiento);
  const documentosRepository = new DocumentosRepository(deps.db);
  const documentos = new DocumentosService(documentosRepository, almacenamiento, tesis);
  const defensasRepository = new DefensasRepository(deps.db);
  const defensas = new DefensasService(
    defensasRepository,
    tesisRepository,
    documentosRepository,
    tesis,
  );
  const importaciones = new ImportacionesService(
    usuariosRepository,
    tesisRepository,
    tesis,
    deps.accounts,
    deps.config,
  );
  const auditoria = new AuditoriaService(new AuditoriaRepository(deps.db), tesis);
  const cronograma = new CronogramaService(
    new CronogramaRepository(deps.db),
    asignacionesRepository,
    defensasRepository,
    tesisRepository,
  );

  const api = Router();
  api.use('/health', new SaludController(deps.db).router);
  api.use('/auth', new AuthController(auth, authDeps).router);
  api.use('/users', new UsuariosController(usuarios, tesis, authDeps).router);
  api.use('/catalogs', new CatalogosController(catalogos, authDeps).router);
  api.use(
    '/notifications',
    new NotificacionesController(notificaciones, authDeps).router,
  );
  api.use('/theses', new TesisController(tesis, jurado, authDeps).router);
  api.use('/advisors', new AsesoresController(tesis, authDeps).router);
  api.use(
    '/assignments',
    new AsignacionesController(asignaciones, authDeps).router,
  );
  api.use('/tasks', new TareasController(tareas, authDeps).router);
  api.use('/defenses', new DefensasController(defensas, authDeps).router);
  api.use(
    '/imports',
    new ImportacionesController(importaciones, authDeps).router,
  );
  api.use('/theses', new DocumentosController(documentos, authDeps).router);
  const auditoriaController = new AuditoriaController(auditoria, authDeps);
  api.use('/audit', auditoriaController.router);
  api.use('/theses', auditoriaController.routerTesis);


  const cronogramaController = new CronogramaController(cronograma, authDeps);
  api.use('/schedule', cronogramaController.router);
  api.use('/events', cronogramaController.routerEventos);

  return { api, usuarios, almacenamiento };
}
