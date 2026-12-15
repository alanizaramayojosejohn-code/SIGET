import 'reflect-metadata';
import 'dotenv/config';
import { crearApp } from './app.js';
import { registrador } from './core/registrador.js';

async function bootstrap(): Promise<void> {
  const { app, db, config } = await crearApp();

  const server = app.listen(config.PORT, () => {
    registrador.info(`SIGET API (Express) en http://localhost:${config.PORT}/api · docs en /api/docs`);
  });

  const shutdown = (signal: string) => {
    registrador.info(`Cerrando por ${signal}`);
    server.close(() => {
      void db.destroy().finally(() => process.exit(0));
    });
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

bootstrap().catch((error) => {
  registrador.error({ err: error }, 'No se pudo arrancar la API');
  process.exit(1);
});
