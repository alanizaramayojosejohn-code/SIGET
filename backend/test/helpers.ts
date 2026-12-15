import 'dotenv/config';
import { randomUUID } from 'node:crypto';
import { rm } from 'node:fs/promises';
import request from 'supertest';
import type { DataSource } from 'typeorm';
import { createApp } from '../src/app.js';
import { AccountExistsError, AccountProvisioner } from '../src/core/auth/account-provisioner.js';
import { TokenVerifier, type VerifiedToken } from '../src/core/auth/token-verifier.js';
import { UnauthorizedError } from '../src/core/http/errors.js';
import { CHECKLIST_PERFIL } from '../src/modules/documentos/checklist-perfil.js';

/** Token simulado: `uid|correo|verificado|nombre` (cualquier otro texto es inválido). */
class FakeVerifier extends TokenVerifier {
  async verify(token: string): Promise<VerifiedToken> {
    const [uid, email, verified, name] = token.split('|');
    if (!uid || !email) throw new UnauthorizedError('Token inválido o vencido');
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

/**
 * Arranca la app Express real (con PostgreSQL) y expone el `DataSource`, un
 * cliente supertest y las cuentas simuladas. `app.get` sustituye al localizador
 * de providers de Nest para los tests que necesitan la instancia falsa.
 */
export async function createTestApp() {
  const accounts = new FakeProvisioner();
  const { app: expressApp, db } = await createApp({
    verifier: new FakeVerifier(),
    accounts,
  });

  const app = {
    close: async () => {
      await db.destroy();
    },
    get: (tokenRef: unknown): unknown => {
      if (tokenRef === AccountProvisioner) return accounts;
      throw new Error('Servicio no disponible en el harness de pruebas');
    },
  };

  return { app, db, accounts, http: () => request(expressApp) };
}

/**
 * Deja el proyecto de la tesis como aprobado por el jurado sin recorrer todo el flujo
 * de documentos. Útil en los tests de defensas, que no prueban esa etapa.
 */
export async function aprobarProyecto(db: DataSource, thesisId: string) {
  await db.query(
    `INSERT INTO "thesis_documents" ("id", "thesis_id", "type", "status", "current_version")
     VALUES ($1, $2, 'proyecto', 'aprobado_jurado', 1)`,
    [randomUUID(), thesisId],
  );
}

/**
 * Formulario de evaluación del perfil completo: todo «tiene», salvo lo que se indique en
 * `cambios` (id del componente → valor y sugerencia).
 */
export function checklistPerfil(cambios: Record<string, { valor: 'corregir' | 'no_tiene'; sugerencia: string }> = {}) {
  return CHECKLIST_PERFIL.map((c) => ({
    item: c.id,
    valor: cambios[c.id]?.valor ?? 'tiene',
    sugerencia: cambios[c.id]?.sugerencia ?? '',
  }));
}

/** Vacía las tablas de negocio, los archivos subidos y el contador de códigos de expediente. */
export async function resetDatabase(db: DataSource) {
  await db.query('TRUNCATE TABLE "notifications", "research_lines", "academic_periods", "defenses", "jury_members", "events", "thesis_documents", "tasks", "assignments", "thesis_tutors", "theses", "users" CASCADE');
  await rm(process.env.UPLOADS_DIR!, { recursive: true, force: true });
  await db.query('ALTER SEQUENCE thesis_code_seq RESTART WITH 1');
}
