import { vi } from 'vitest';
import type { INestApplication } from '@nestjs/common';
import type { DataSource } from 'typeorm';
import { bearer, createTestApp, resetDatabase, token } from './helpers.js';

// El entorno se lee al importar AppModule, así que debe fijarse antes de los imports.
vi.hoisted(() => {
  process.env.BOOTSTRAP_ADMIN_EMAIL = 'admin@sistemas.edu.bo';
});

describe('Autenticación y usuarios (e2e)', () => {
  let app: INestApplication;
  let db: DataSource;
  let http: ReturnType<typeof createTestApp> extends Promise<infer T> ? T['http'] : never;

  beforeAll(async () => {
    ({ app, db, http } = await createTestApp());
  });

  beforeEach(async () => {
    await resetDatabase(db);
  });

  afterAll(async () => {
    await app.close();
  });

  it('rechaza peticiones sin token', async () => {
    await http().get('/api/auth/me').expect(401);
    await http().get('/api/auth/me').set('Authorization', 'Basic abc').expect(401);
  });

  it('rechaza un token inválido', async () => {
    await http().get('/api/auth/me').set(bearer('malo')).expect(401);
  });

  it('rechaza correos que no son institucionales', async () => {
    await http().get('/api/auth/me').set(bearer(token('u1', 'diego@gmail.com'))).expect(403);
    await http().get('/api/auth/me').set(bearer(token('u1', 'diego@sistemas.edu.bo.evil.com'))).expect(403);
  });

  it('rechaza correos sin verificar', async () => {
    await http().get('/api/auth/me').set(bearer(token('u1', 'diego@sistemas.edu.bo', false))).expect(403);
  });

  it('crea al universitario en su primer ingreso y lo reutiliza después', async () => {
    const t = token('u1', 'Diego.Mamani@SISTEMAS.edu.bo', true, 'Diego Mamani Peralta');
    const first = await http().get('/api/auth/me').set(bearer(t)).expect(200);
    expect(first.body).toMatchObject({
      name: 'Diego Mamani Peralta',
      email: 'diego.mamani@sistemas.edu.bo',
      role: 'universitario',
    });
    expect(first.body.id).toMatch(/^[0-9a-f-]{36}$/);
    expect(first.body).toMatchObject({ studentCode: null, area: null, mustChangePassword: false });
    expect(Number.isNaN(Date.parse(first.body.createdAt))).toBe(false);

    const second = await http().get('/api/auth/me').set(bearer(t)).expect(200);
    expect(second.body.id).toBe(first.body.id);
    expect(await db.query('SELECT count(*)::int AS n FROM "users"')).toEqual([{ n: 1 }]);
  });

  it('soporta dos primeros ingresos simultáneos sin duplicar', async () => {
    const t = token('u9', 'carrera@sistemas.edu.bo');
    const [a, b] = await Promise.all([
      http().get('/api/auth/me').set(bearer(t)),
      http().get('/api/auth/me').set(bearer(t)),
    ]);
    expect([a.status, b.status]).toEqual([200, 200]);
    expect(a.body.id).toBe(b.body.id);
  });

  it('el correo de BOOTSTRAP_ADMIN_EMAIL nace administrador', async () => {
    const res = await http().get('/api/auth/me').set(bearer(token('a1', 'admin@sistemas.edu.bo'))).expect(200);
    expect(res.body.role).toBe('administrador');
  });

  describe('gestión de usuarios', () => {
    const admin = token('a1', 'admin@sistemas.edu.bo');
    const diego = token('u1', 'diego@sistemas.edu.bo', true, 'Diego');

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

    it('el administrador corrige el nombre de un usuario', async () => {
      const me = await http().get('/api/auth/me').set(bearer(diego));
      await http().get('/api/auth/me').set(bearer(admin));
      const res = await http()
        .patch(`/api/users/${me.body.id}`)
        .set(bearer(admin))
        .send({ name: '  Diego Mamani Peralta  ' })
        .expect(200);
      expect(res.body.name).toBe('Diego Mamani Peralta');
      await http().patch(`/api/users/${me.body.id}`).set(bearer(admin)).send({ name: 'x' }).expect(400);
    });

    it('valida los datos de entrada', async () => {
      const me = await http().get('/api/auth/me').set(bearer(diego));
      await http().get('/api/auth/me').set(bearer(admin));
      await http().patch(`/api/users/${me.body.id}`).set(bearer(admin)).send({ role: 'rey' }).expect(400);
      await http().patch(`/api/users/${me.body.id}`).set(bearer(admin)).send({ extra: 1 }).expect(400);
      await http().patch('/api/users/no-es-uuid').set(bearer(admin)).send({ active: false }).expect(400);
    });

    it('registra el último acceso del usuario', async () => {
      const me = await http().get('/api/auth/me').set(bearer(diego));
      await http().get('/api/auth/me').set(bearer(admin));

      const before = await http().get(`/api/users/${me.body.id}`).set(bearer(admin)).expect(200);
      expect(new Date(before.body.lastAccessAt).getTime()).toBeLessThanOrEqual(Date.now());

      const never = await http().get('/api/users').set(bearer(admin)).expect(200);
      expect(never.body.every((u: { lastAccessAt: string | null }) => u.lastAccessAt !== null)).toBe(true);
    });

    it('el administrador pre-registra a un usuario y este entra con su rol al primer ingreso', async () => {
      await http().get('/api/auth/me').set(bearer(admin));
      const created = await http()
        .post('/api/users')
        .set(bearer(admin))
        .send({ email: 'Carla.Meneses@sistemas.edu.bo', name: 'Mg. Carla Meneses', role: 'docente', area: 'Ciencia de datos' })
        .expect(201);
      expect(created.body).toMatchObject({ email: 'carla.meneses@sistemas.edu.bo', role: 'docente', firebaseUid: null });

      const me = await http()
        .get('/api/auth/me')
        .set(bearer(token('c1', 'carla.meneses@sistemas.edu.bo', true, 'Carla')))
        .expect(200);
      expect(me.body).toMatchObject({ id: created.body.id, role: 'docente', name: 'Mg. Carla Meneses' });
      expect(await db.query('SELECT count(*)::int AS n FROM "users"')).toEqual([{ n: 2 }]);
    });

    it('al pre-registrar valida permisos, dominio y duplicados', async () => {
      await http().get('/api/auth/me').set(bearer(admin));
      await http().get('/api/auth/me').set(bearer(diego));
      const body = { email: 'nuevo@sistemas.edu.bo', name: 'Nuevo Usuario', role: 'universitario', studentCode: '2020-12345' };

      await http().post('/api/users').set(bearer(diego)).send(body).expect(403);
      await http().post('/api/users').set(bearer(admin)).send({ ...body, email: 'nuevo@gmail.com' }).expect(400);
      await http().post('/api/users').set(bearer(admin)).send({ ...body, role: 'rey' }).expect(400);
      await http().post('/api/users').set(bearer(admin)).send(body).expect(201);
      await http().post('/api/users').set(bearer(admin)).send(body).expect(409);
      await http()
        .post('/api/users')
        .set(bearer(admin))
        .send({ ...body, email: 'otro@sistemas.edu.bo' })
        .expect(409);
      await http().post('/api/users').set(bearer(admin)).send({ ...body, email: 'diego@sistemas.edu.bo' }).expect(409);
    });

    it('un usuario desactivado pierde el acceso', async () => {
      const me = await http().get('/api/auth/me').set(bearer(diego));
      await http().get('/api/auth/me').set(bearer(admin));
      await http().patch(`/api/users/${me.body.id}`).set(bearer(admin)).send({ active: false }).expect(200);
      await http().get('/api/auth/me').set(bearer(diego)).expect(403);
    });
  });
});
