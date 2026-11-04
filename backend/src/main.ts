import { NestFactory } from '@nestjs/core';
import { ConfigService } from '@nestjs/config';
import { AppModule } from './app.module.js';
import { configureApp } from './setup.js';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  configureApp(app);
  const port = app.get(ConfigService).get<number>('PORT')!;
  await app.listen(port);
  console.log(`SIGET API en http://localhost:${port}/api  ·  docs en /api/docs`);
}
await bootstrap();
