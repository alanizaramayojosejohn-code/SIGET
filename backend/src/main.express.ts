import 'reflect-metadata';
import 'dotenv/config';
import { createApp } from './app.js';
import { logger } from './core/logger.js';

async function bootstrap(): Promise<void> {
  const { app, db, config } = await createApp();

  const server = app.listen(config.PORT, () => {
    logger.info(`SIGET API (Express) en http://localhost:${config.PORT}/api · docs en /api/docs`);
  });

  const shutdown = (signal: string) => {
    logger.info(`Cerrando por ${signal}`);
    server.close(() => {
      void db.destroy().finally(() => process.exit(0));
    });
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

bootstrap().catch((error) => {
  logger.error({ err: error }, 'No se pudo arrancar la API');
  process.exit(1);
});
