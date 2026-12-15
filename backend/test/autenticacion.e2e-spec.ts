import { vi } from 'vitest';
import type { DataSource } from 'typeorm';
import { bearer, crearAppDePrueba, reiniciarBaseDatos, token } from './helpers.js';

// El entorno se lee al crear la app, así que debe fijarse antes de los imports.
vi.hoisted(() => {
  process.env.BOOTSTRAP_ADMIN_EMAIL = 'admin@sistemas.edu.bo';
});

describe('Autenticación y usuarios (e2e)', () => {
  let app: Awaited<ReturnType<typeof crearAppDePrueba>>['app'];
  let db: DataSource;
  let http: Awaited<ReturnType<typeof crearAppDePrueba>>['http'];

  beforeAll(async () => {
    ({ app, db, http } = await crearAppDePrueba());
  });

  beforeEach(async () => {
    await reiniciarBaseDatos(db);
  });

  afterAll(async () => {
    await app.close();
  });

  it('rechaza peticiones sin token', async () => {
    await http().get('/api/auth/yo').expect(401);
    await http().get('/api/auth/yo').set('Authorization', 'Basic abc').expect(401);
  });

  it('rechaza un token inválido', async () => {
    await http().get('/api/auth/yo').set(bearer('malo')).expect(401);
  });

  it('rechaza correos que no son institucionales', async () => {
    await http().get('/api/auth/yo').set(bearer(token('u1', 'diego@gmail.com'))).expect(403);
    await http().get('/api/auth/yo').set(bearer(token('u1', 'diego@sistemas.edu.bo.evil.com'))).expect(403);
  });

  it('rechaza correos sin verificar', async () => {
    await http().get('/api/auth/yo').set(bearer(token('u1', 'diego@sistemas.edu.bo', false))).expect(403);
  });

  it('crea al universitario en su primer ingreso y lo reutiliza después', async () => {
    const t = token('u1', 'Diego.Mamani@SISTEMAS.edu.bo', true, 'Diego Mamani Peralta');
    const first = await http().get('/api/auth/yo').set(bearer(t)).expect(200);
    expect(first.body).toMatchObject({
      nombre: 'Diego Mamani Peralta',
      correo: 'diego.mamani@sistemas.edu.bo',
      rol: 'universitario',
    });
    expect(first.body.id).toMatch(/^[0-9a-f-]{36}$/);
    expect(first.body).toMatchObject({ codigoEstudiante: null, area: null, debeCambiarPassword: false });
    expect(Number.isNaN(Date.parse(first.body.creadoEn))).toBe(false);

    const second = await http().get('/api/auth/yo').set(bearer(t)).expect(200);
    expect(second.body.id).toBe(first.body.id);
    expect(await db.query('SELECT count(*)::int AS n FROM "usuarios"')).toEqual([{ n: 1 }]);
  });

  it('soporta dos primeros ingresos simultáneos sin duplicar', async () => {
    const t = token('u9', 'carrera@sistemas.edu.bo');
    const [a, b] = await Promise.all([
      http().get('/api/auth/yo').set(bearer(t)),
      http().get('/api/auth/yo').set(bearer(t)),
    ]);
    expect([a.status, b.status]).toEqual([200, 200]);
    expect(a.body.id).toBe(b.body.id);
  });

  it('el correo de BOOTSTRAP_ADMIN_EMAIL nace administrador', async () => {
    const res = await http().get('/api/auth/yo').set(bearer(token('a1', 'admin@sistemas.edu.bo'))).expect(200);
    expect(res.body.rol).toBe('administrador');
  });

  describe('gestión de usuarios', () => {
    const admin = token('a1', 'admin@sistemas.edu.bo');
    const diego = token('u1', 'diego@sistemas.edu.bo', true, 'Diego');

    it('solo el administrador puede listar usuarios', async () => {
      await http().get('/api/auth/yo').set(bearer(diego));
      await http().get('/api/usuarios').set(bearer(diego)).expect(403);
      await http().get('/api/usuarios').set(bearer(admin)).expect(200);
    });

    it('el administrador cambia el rol y el cambio rige de inmediato', async () => {
      const me = await http().get('/api/auth/yo').set(bearer(diego));
      await http().get('/api/auth/yo').set(bearer(admin));

      const res = await http()
        .patch(`/api/usuarios/${me.body.id}`)
        .set(bearer(admin))
        .send({ rol: 'docente' })
        .expect(200);
      expect(res.body.rol).toBe('docente');

      const after = await http().get('/api/auth/yo').set(bearer(diego)).expect(200);
      expect(after.body.rol).toBe('docente');
    });

    it('el administrador corrige el nombre de un usuario', async () => {
      const me = await http().get('/api/auth/yo').set(bearer(diego));
      await http().get('/api/auth/yo').set(bearer(admin));
      const res = await http()
        .patch(`/api/usuarios/${me.body.id}`)
        .set(bearer(admin))
        .send({ nombre: '  Diego Mamani Peralta  ' })
        .expect(200);
      expect(res.body.nombre).toBe('Diego Mamani Peralta');
      await http().patch(`/api/usuarios/${me.body.id}`).set(bearer(admin)).send({ nombre: 'x' }).expect(400);
    });

    it('valida los datos de entrada', async () => {
      const me = await http().get('/api/auth/yo').set(bearer(diego));
      await http().get('/api/auth/yo').set(bearer(admin));
      await http().patch(`/api/usuarios/${me.body.id}`).set(bearer(admin)).send({ rol: 'rey' }).expect(400);
      await http().patch(`/api/usuarios/${me.body.id}`).set(bearer(admin)).send({ extra: 1 }).expect(400);
      await http().patch('/api/usuarios/no-es-uuid').set(bearer(admin)).send({ activo: false }).expect(400);
    });

    it('registra el último acceso del usuario', async () => {
      const me = await http().get('/api/auth/yo').set(bearer(diego));
      await http().get('/api/auth/yo').set(bearer(admin));

      const before = await http().get(`/api/usuarios/${me.body.id}`).set(bearer(admin)).expect(200);
      expect(new Date(before.body.ultimoAccesoEn).getTime()).toBeLessThanOrEqual(Date.now());

      const never = await http().get('/api/usuarios').set(bearer(admin)).expect(200);
      expect(never.body.every((u: { ultimoAccesoEn: string | null }) => u.ultimoAccesoEn !== null)).toBe(true);
    });

    it('el administrador pre-registra a un usuario y este entra con su rol al primer ingreso', async () => {
      await http().get('/api/auth/yo').set(bearer(admin));
      const created = await http()
        .post('/api/usuarios')
        .set(bearer(admin))
        .send({ correo: 'Carla.Meneses@sistemas.edu.bo', nombre: 'Mg. Carla Meneses', rol: 'docente', area: 'Ciencia de datos' })
        .expect(201);
      expect(created.body).toMatchObject({ correo: 'carla.meneses@sistemas.edu.bo', rol: 'docente', uidFirebase: null });

      const me = await http()
        .get('/api/auth/yo')
        .set(bearer(token('c1', 'carla.meneses@sistemas.edu.bo', true, 'Carla')))
        .expect(200);
      expect(me.body).toMatchObject({ id: created.body.id, rol: 'docente', nombre: 'Mg. Carla Meneses' });
      expect(await db.query('SELECT count(*)::int AS n FROM "usuarios"')).toEqual([{ n: 2 }]);
    });

    it('al pre-registrar valida permisos, dominio y duplicados', async () => {
      await http().get('/api/auth/yo').set(bearer(admin));
      await http().get('/api/auth/yo').set(bearer(diego));
      const body = { correo: 'nuevo@sistemas.edu.bo', nombre: 'Nuevo Usuario', rol: 'universitario', codigoEstudiante: '2020-12345' };

      await http().post('/api/usuarios').set(bearer(diego)).send(body).expect(403);
      await http().post('/api/usuarios').set(bearer(admin)).send({ ...body, correo: 'nuevo@gmail.com' }).expect(400);
      await http().post('/api/usuarios').set(bearer(admin)).send({ ...body, rol: 'rey' }).expect(400);
      await http().post('/api/usuarios').set(bearer(admin)).send(body).expect(201);
      await http().post('/api/usuarios').set(bearer(admin)).send(body).expect(409);
      await http()
        .post('/api/usuarios')
        .set(bearer(admin))
        .send({ ...body, correo: 'otro@sistemas.edu.bo' })
        .expect(409);
      await http().post('/api/usuarios').set(bearer(admin)).send({ ...body, correo: 'diego@sistemas.edu.bo' }).expect(409);
    });

    it('un usuario desactivado pierde el acceso', async () => {
      const me = await http().get('/api/auth/yo').set(bearer(diego));
      await http().get('/api/auth/yo').set(bearer(admin));
      await http().patch(`/api/usuarios/${me.body.id}`).set(bearer(admin)).send({ activo: false }).expect(200);
      await http().get('/api/auth/yo').set(bearer(diego)).expect(403);
    });
  });
});
