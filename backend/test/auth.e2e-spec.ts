import { vi } from 'vitest';
import { Test } from '@nestjs/testing';
import { UnauthorizedException, type INestApplication } from '@nestjs/common';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { AppModule } from './../src/app.module.js';
import { TokenVerifier, type VerifiedToken } from './../src/auth/token-verifier.js';
import { configureApp } from './../src/setup.js';

// El entorno se lee al importar AppModule, así que debe fijarse antes de los imports.
vi.hoisted(() => {
  process.env.BOOTSTRAP_ADMIN_EMAIL = 'admin@siget.edu.pe';
});

/** Token simulado: `uid|correo|verificado|nombre` (cualquier otro texto es inválido). */
class FakeVerifier extends TokenVerifier {
  async verify(token: string): Promise<VerifiedToken> {
    const [uid, email, verified, name] = token.split('|');
    if (!uid || !email) throw new UnauthorizedException('Token inválido o vencido');
    return { uid, email, emailVerified: verified === 'true', name: name ? decodeURIComponent(name) : undefined };
  }
}

const token = (uid: string, email: string, verified = true, name = '') =>
  `${uid}|${email}|${verified}|${encodeURIComponent(name)}`;
const bearer = (t: string) => ({ Authorization: `Bearer ${t}` });

describe('Autenticación y usuarios (e2e)', () => {
  let app: INestApplication;
  let db: DataSource;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(TokenVerifier)
      .useClass(FakeVerifier)
      .compile();
    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();
    db = app.get(DataSource);
  });

  beforeEach(async () => {
    await db.query('TRUNCATE TABLE "users"');
  });

  afterAll(async () => {
    await app.close();
  });

  const http = () => request(app.getHttpServer());

  it('rechaza peticiones sin token', async () => {
    await http().get('/api/auth/me').expect(401);
    await http().get('/api/auth/me').set('Authorization', 'Basic abc').expect(401);
  });

  it('rechaza un token inválido', async () => {
    await http().get('/api/auth/me').set(bearer('malo')).expect(401);
  });

  it('rechaza correos que no son institucionales', async () => {
    await http().get('/api/auth/me').set(bearer(token('u1', 'diego@gmail.com'))).expect(403);
    await http().get('/api/auth/me').set(bearer(token('u1', 'diego@siget.edu.pe.evil.com'))).expect(403);
  });

  it('rechaza correos sin verificar', async () => {
    await http().get('/api/auth/me').set(bearer(token('u1', 'diego@siget.edu.pe', false))).expect(403);
  });

  it('crea al universitario en su primer ingreso y lo reutiliza después', async () => {
    const t = token('u1', 'Diego.Mamani@SIGET.edu.pe', true, 'Diego Mamani Peralta');
    const first = await http().get('/api/auth/me').set(bearer(t)).expect(200);
    expect(first.body).toMatchObject({
      name: 'Diego Mamani Peralta',
      email: 'diego.mamani@siget.edu.pe',
      role: 'universitario',
    });
    expect(first.body.id).toMatch(/^[0-9a-f-]{36}$/);

    const second = await http().get('/api/auth/me').set(bearer(t)).expect(200);
    expect(second.body.id).toBe(first.body.id);
    expect(await db.query('SELECT count(*)::int AS n FROM "users"')).toEqual([{ n: 1 }]);
  });

  it('soporta dos primeros ingresos simultáneos sin duplicar', async () => {
    const t = token('u9', 'carrera@siget.edu.pe');
    const [a, b] = await Promise.all([
      http().get('/api/auth/me').set(bearer(t)),
      http().get('/api/auth/me').set(bearer(t)),
    ]);
    expect([a.status, b.status]).toEqual([200, 200]);
    expect(a.body.id).toBe(b.body.id);
  });

  it('el correo de BOOTSTRAP_ADMIN_EMAIL nace administrador', async () => {
    const res = await http().get('/api/auth/me').set(bearer(token('a1', 'admin@siget.edu.pe'))).expect(200);
    expect(res.body.role).toBe('administrador');
  });

  describe('gestión de usuarios', () => {
    const admin = token('a1', 'admin@siget.edu.pe');
    const diego = token('u1', 'diego@siget.edu.pe', true, 'Diego');

    it('solo el administrador puede listar usuarios', async () => {
      await http().get('/api/auth/me').set(bearer(diego));
      await http().get('/api/users').set(bearer(diego)).expect(403);
      await http().get('/api/users').set(bearer(admin)).expect(200);
    });

    it('el administrador cambia el rol y el cambio rige de inmediato', async () => {
      const me = await http().get('/api/auth/me').set(bearer(diego));
      await http().get('/api/auth/me').set(bearer(admin));

      const res = await http()
        .patch(`/api/users/${me.body.id}`)
        .set(bearer(admin))
        .send({ role: 'docente' })
        .expect(200);
      expect(res.body.role).toBe('docente');

      const after = await http().get('/api/auth/me').set(bearer(diego)).expect(200);
      expect(after.body.role).toBe('docente');
    });

    it('valida los datos de entrada', async () => {
      const me = await http().get('/api/auth/me').set(bearer(diego));
      await http().get('/api/auth/me').set(bearer(admin));
      await http().patch(`/api/users/${me.body.id}`).set(bearer(admin)).send({ role: 'rey' }).expect(400);
      await http().patch(`/api/users/${me.body.id}`).set(bearer(admin)).send({ extra: 1 }).expect(400);
      await http().patch('/api/users/no-es-uuid').set(bearer(admin)).send({ active: false }).expect(400);
    });

    it('un usuario desactivado pierde el acceso', async () => {
      const me = await http().get('/api/auth/me').set(bearer(diego));
      await http().get('/api/auth/me').set(bearer(admin));
      await http().patch(`/api/users/${me.body.id}`).set(bearer(admin)).send({ active: false }).expect(200);
      await http().get('/api/auth/me').set(bearer(diego)).expect(403);
    });
  });
});
