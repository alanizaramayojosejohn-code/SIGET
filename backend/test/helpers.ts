import { rm } from 'node:fs/promises';
import { Test } from '@nestjs/testing';
import { UnauthorizedException, type INestApplication } from '@nestjs/common';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module.js';
import { AccountExistsError, AccountProvisioner } from '../src/auth/account-provisioner.js';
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

/** Cuentas de Firebase simuladas: guarda lo que se crea y las contraseñas, sin tocar Firebase. */
export class FakeProvisioner extends AccountProvisioner {
  accounts = new Map<string, { uid: string; email: string; password: string; name: string }>();
  private next = 1;

  async createAccount({ email, password, name }: { email: string; password: string; name: string }) {
    if ([...this.accounts.values()].some((a) => a.email === email)) throw new AccountExistsError(email);
    const uid = 'fb-' + this.next++;
    this.accounts.set(uid, { uid, email, password, name });
    return uid;
  }

  async setPassword(uid: string, password: string) {
    const account = this.accounts.get(uid);
    if (account) account.password = password;
  }

  async deleteAccount(uid: string) {
    this.accounts.delete(uid);
  }
}

export const token = (uid: string, email: string, verified = true, name = '') =>
  `${uid}|${email}|${verified}|${encodeURIComponent(name)}`;

export const bearer = (t: string) => ({ Authorization: `Bearer ${t}` });

export async function createTestApp() {
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(TokenVerifier)
    .useClass(FakeVerifier)
    .overrideProvider(AccountProvisioner)
    .useClass(FakeProvisioner)
    .compile();
  const app: INestApplication = moduleRef.createNestApplication();
  configureApp(app);
  await app.init();
  return { app, db: app.get(DataSource), http: () => request(app.getHttpServer()) };
}

/** Vacía las tablas de negocio, los archivos subidos y el contador de códigos de expediente. */
export async function resetDatabase(db: DataSource) {
  await db.query('TRUNCATE TABLE "notifications", "research_lines", "academic_periods", "defense_scores", "defenses", "evaluation_observations", "evaluations", "thesis_reports", "jury_members", "events", "observations", "reviews", "submissions", "tasks", "assignments", "thesis_tutors", "theses", "users" CASCADE');
  await rm(process.env.UPLOADS_DIR!, { recursive: true, force: true });
  await db.query('ALTER SEQUENCE thesis_code_seq RESTART WITH 1');
}
