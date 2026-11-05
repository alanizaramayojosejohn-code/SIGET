import { rm } from 'node:fs/promises';
import { Test } from '@nestjs/testing';
import { UnauthorizedException, type INestApplication } from '@nestjs/common';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module.js';
import { TokenVerifier, type VerifiedToken } from '../src/auth/token-verifier.js';
import { configureApp } from '../src/setup.js';

/** Token simulado: `uid|correo|verificado|nombre` (cualquier otro texto es inválido). */
class FakeVerifier extends TokenVerifier {
  async verify(token: string): Promise<VerifiedToken> {
    const [uid, email, verified, name] = token.split('|');
    if (!uid || !email) throw new UnauthorizedException('Token inválido o vencido');
    return { uid, email, emailVerified: verified === 'true', name: name ? decodeURIComponent(name) : undefined };
  }
}

export const token = (uid: string, email: string, verified = true, name = '') =>
  `${uid}|${email}|${verified}|${encodeURIComponent(name)}`;

export const bearer = (t: string) => ({ Authorization: `Bearer ${t}` });

export async function createTestApp() {
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(TokenVerifier)
    .useClass(FakeVerifier)
    .compile();
  const app: INestApplication = moduleRef.createNestApplication();
  configureApp(app);
  await app.init();
  return { app, db: app.get(DataSource), http: () => request(app.getHttpServer()) };
}

/** Vacía las tablas de negocio, los archivos subidos y el contador de códigos de expediente. */
export async function resetDatabase(db: DataSource) {
  await db.query('TRUNCATE TABLE "defense_scores", "defenses", "evaluation_observations", "evaluations", "thesis_reports", "jury_members", "events", "observations", "reviews", "submissions", "tasks", "assignments", "thesis_tutors", "theses", "users" CASCADE');
  await rm(process.env.UPLOADS_DIR!, { recursive: true, force: true });
  await db.query('ALTER SEQUENCE thesis_code_seq RESTART WITH 1');
}
