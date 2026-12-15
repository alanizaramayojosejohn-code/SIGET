import { Router } from 'express';
import type { DataSource } from 'typeorm';
import type { ConfigApp } from './config/entorno.js';
import type { AprovisionadorCuentas } from './core/autenticacion/aprovisionador-cuentas.js';
import type { VerificadorToken } from './core/autenticacion/verificador-token.js';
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

export interface DependenciasContenedor {
  config: ConfigApp;
  db: DataSource;
  verificador: VerificadorToken;
  cuentas: AprovisionadorCuentas;
}

export interface Contenedor {
  api: Router;
  usuarios: UsuariosService;
  almacenamiento: AlmacenamientoArchivos;
}

/**
 * Composition root: instancia repositorios y servicios una sola vez y monta los
 * routers. Aquí se sustituye el sistema de módulos/DI de Nest.
 */
export function construirContenedor(dependencias: DependenciasContenedor): Contenedor {
  const usuariosRepository = new UsuariosRepository(dependencias.db);
  const usuarios = new UsuariosService(usuariosRepository, dependencias.config, new CatalogosRepository(dependencias.db));
  const almacenamiento = new AlmacenamientoDiscoLocal(dependencias.config);
  const auth = new AuthService(usuarios, dependencias.cuentas);
  const dependenciasAuth = { verificador: dependencias.verificador, usuarios, config: dependencias.config };

  const notificaciones = new NotificacionesService(new NotificacionesRepository(dependencias.db));
  const tesisRepository = new TesisRepository(dependencias.db);
  const tesis = new TesisService(tesisRepository, usuariosRepository, dependencias.config);
  const jurado = new JuradoService(tesisRepository, usuariosRepository, tesis);
  const catalogos = new CatalogosService(new CatalogosRepository(dependencias.db), tesisRepository);
  const asignacionesRepository = new AsignacionesRepository(dependencias.db);
  const asignaciones = new AsignacionesService(asignacionesRepository, tesisRepository, almacenamiento);
  const tareas = new TareasService(asignacionesRepository, tesisRepository, almacenamiento);
  const documentosRepository = new DocumentosRepository(dependencias.db);
  const documentos = new DocumentosService(documentosRepository, almacenamiento, tesis);
  const defensasRepository = new DefensasRepository(dependencias.db);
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
    dependencias.cuentas,
    dependencias.config,
  );
  const auditoria = new AuditoriaService(new AuditoriaRepository(dependencias.db), tesis);
  const cronograma = new CronogramaService(
    new CronogramaRepository(dependencias.db),
    asignacionesRepository,
    defensasRepository,
    tesisRepository,
  );

  const api = Router();
  api.use('/salud', new SaludController(dependencias.db).router);
  api.use('/auth', new AuthController(auth, dependenciasAuth).router);
  api.use('/usuarios', new UsuariosController(usuarios, tesis, dependenciasAuth).router);
  api.use('/catalogos', new CatalogosController(catalogos, dependenciasAuth).router);
  api.use(
    '/notificaciones',
    new NotificacionesController(notificaciones, dependenciasAuth).router,
  );
  api.use('/tesis', new TesisController(tesis, jurado, dependenciasAuth).router);
  api.use('/asesores', new AsesoresController(tesis, dependenciasAuth).router);
  api.use(
    '/asignaciones',
    new AsignacionesController(asignaciones, dependenciasAuth).router,
  );
  api.use('/tareas', new TareasController(tareas, dependenciasAuth).router);
  api.use('/defensas', new DefensasController(defensas, dependenciasAuth).router);
  api.use(
    '/importaciones',
    new ImportacionesController(importaciones, dependenciasAuth).router,
  );
  api.use('/tesis', new DocumentosController(documentos, dependenciasAuth).router);
  const auditoriaController = new AuditoriaController(auditoria, dependenciasAuth);
  api.use('/auditoria', auditoriaController.router);
  api.use('/tesis', auditoriaController.routerTesis);


  const cronogramaController = new CronogramaController(cronograma, dependenciasAuth);
  api.use('/cronograma', cronogramaController.router);
  api.use('/eventos', cronogramaController.routerEventos);

  return { api, usuarios, almacenamiento };
}
