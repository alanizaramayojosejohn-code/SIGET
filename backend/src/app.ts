import cors from 'cors';
import express from 'express';
import { pinoHttp } from 'pino-http';
import type { DataSource } from 'typeorm';
import { loadConfig, type AppConfig } from './config/env.js';
import { buildContainer } from './container.js';
import type { AccountProvisioner } from './core/auth/account-provisioner.js';
import { FirebaseAccountProvisioner } from './core/auth/firebase-account-provisioner.js';
import { FirebaseTokenVerifier } from './core/auth/firebase-token-verifier.js';
import type { TokenVerifier } from './core/auth/token-verifier.js';
import { mountDocs } from './core/http/docs.js';
import { errorHandler, notFound } from './core/http/error-handler.js';
import { logger } from './core/logger.js';
import { createDataSource } from './db/data-source.js';

export interface CreateAppOptions {
  config?: AppConfig;
  db?: DataSource;
  verifier?: TokenVerifier;
  accounts?: AccountProvisioner;
}

export interface CreatedApp {
  app: express.Express;
  db: DataSource;
  config: AppConfig;
}

/**
 * Construye la app Express. Acepta dependencias ya creadas para poder
 * sustituirlas en las pruebas (verificador y provisión de Firebase falsos).
 */
export async function createApp(options: CreateAppOptions = {}): Promise<CreatedApp> {
  const config = options.config ?? loadConfig();
  const db = options.db ?? (await createDataSource(config));
  const verifier = options.verifier ?? new FirebaseTokenVerifier(config);
  const accounts = options.accounts ?? new FirebaseAccountProvisioner(config);

  const { api } = buildContainer({ config, db, verifier, accounts });

  const app = express();
  app.disable('x-powered-by');
  app.use(pinoHttp({ logger }));
  app.use(cors({ origin: config.corsOrigins, credentials: true }));
  app.use(express.json({ limit: '100kb' }));
  app.use(express.urlencoded({ extended: true, limit: '100kb' }));

  app.use('/api', api);
  mountDocs(app);

  app.use(notFound);
  app.use(errorHandler);

  return { app, db, config };
}
