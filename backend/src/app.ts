import cors from 'cors';
import express from 'express';
import { pinoHttp } from 'pino-http';
import type { DataSource } from 'typeorm';
import { cargarConfig, type ConfigApp } from './config/entorno.js';
import { construirContenedor } from './container.js';
import type { AprovisionadorCuentas } from './core/autenticacion/aprovisionador-cuentas.js';
import { AprovisionadorCuentasFirebase } from './core/autenticacion/aprovisionador-cuentas-firebase.js';
import { VerificadorTokenFirebase } from './core/autenticacion/verificador-token-firebase.js';
import type { VerificadorToken } from './core/autenticacion/verificador-token.js';
import { montarDocs } from './core/http/documentacion.js';
import { manejadorErrores, noEncontrado } from './core/http/manejador-errores.js';
import { registrador } from './core/registrador.js';
import { crearDataSource } from './db/fuente-datos.js';

export interface OpcionesApp {
  config?: ConfigApp;
  db?: DataSource;
  verificador?: VerificadorToken;
  cuentas?: AprovisionadorCuentas;
}

export interface AppCreada {
  app: express.Express;
  db: DataSource;
  config: ConfigApp;
}

/**
 * Construye la app Express. Acepta dependencias ya creadas para poder
 * sustituirlas en las pruebas (verificador y provisión de Firebase falsos).
 */
export async function crearApp(options: OpcionesApp = {}): Promise<AppCreada> {
  const config = options.config ?? cargarConfig();
  const db = options.db ?? (await crearDataSource(config));
  const verificador = options.verificador ?? new VerificadorTokenFirebase(config);
  const cuentas = options.cuentas ?? new AprovisionadorCuentasFirebase(config);

  const { api } = construirContenedor({ config, db, verificador, cuentas });

  const app = express();
  app.disable('x-powered-by');
  app.use(pinoHttp({ logger: registrador }));
  app.use(cors({ origin: config.corsOrigins, credentials: true }));
  app.use(express.json({ limit: '100kb' }));
  app.use(express.urlencoded({ extended: true, limit: '100kb' }));

  app.use('/api', api);
  montarDocs(app);

  app.use(noEncontrado);
  app.use(manejadorErrores);

  return { app, db, config };
}
