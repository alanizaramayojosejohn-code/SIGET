import { vi } from 'vitest';
import type { INestApplication } from '@nestjs/common';
import type { DataSource } from 'typeorm';
import { AccountProvisioner } from '../src/auth/account-provisioner.js';
import { bearer, createTestApp, FakeProvisioner, resetDatabase, token } from './helpers.js';

vi.hoisted(() => {
  process.env.BOOTSTRAP_ADMIN_EMAIL = 'admin@sistemas.edu.bo';
});

describe('Alta masiva de estudiantes (e2e)', () => {
  let app: INestApplication;
  let db: DataSource;
  let http: Awaited<ReturnType<typeof createTestApp>>['http'];
  let fake: FakeProvisioner;

  const admin = token('a1', 'admin@sistemas.edu.bo');
  const carla = token('d1', 'carla.meneses@sistemas.edu.bo', true, 'Mg. Carla Meneses');
  let carlaId: string;

  const row = (over: Record<string, string> = {}) => ({
    nombres: 'Diego Andrés',
    apellidos: 'Mamani Peralta',
    carnet: '7777777',
    ...over,
  });
  const post = (body: object, who = admin) => http().post('/api/imports/students').set(bearer(who)).send(body);

  beforeAll(async () => {
    ({ app, db, http } = await createTestApp());
    fake = app.get(AccountProvisioner) as FakeProvisioner;
  });

  beforeEach(async () => {
    await resetDatabase(db);
    fake.accounts.clear();
    await http().get('/api/auth/me').set(bearer(admin));
    const me = await http().get('/api/auth/me').set(bearer(carla));
    carlaId = me.body.id;
    await http().patch(`/api/users/${carlaId}`).set(bearer(admin)).send({ role: 'docente' }).expect(200);
  });

  afterAll(async () => {
    await app.close();
  });

  it('solo el administrador importa', async () => {
    await post({ rows: [row()], period: '2026-II' }, carla).expect(403);
  });

  it('valida el cuerpo', async () => {
    await post({ rows: [], period: '2026-II' }).expect(400);
    await post({ rows: [row()], period: '2026' }).expect(400);
    await post({ rows: [row({ extra: 'x' })], period: '2026-II' }).expect(400);
  });

  it('por defecto solo valida: no crea cuentas ni usuarios', async () => {
    const res = await post({ rows: [row()], period: '2026-II' }).expect(200);
    expect(res.body.dryRun).toBe(true);
    expect(res.body.rows[0]).toMatchObject({ email: 'diego.mamani@sistemas.edu.bo', status: 'valid' });
    expect(fake.accounts.size).toBe(0);
    expect(await db.query(`SELECT count(*)::int AS n FROM "users" WHERE role = 'universitario'`)).toEqual([{ n: 0 }]);
  });

  it('crea la cuenta con nombre.apellido y contraseña carnet+sisINF', async () => {
    const res = await post({ rows: [row({ codigo: '2019-45088' })], period: '2026-II', dryRun: false }).expect(200);
    expect(res.body.summary).toMatchObject({ total: 1, created: 1 });

    const [account] = [...fake.accounts.values()];
    expect(account).toMatchObject({ email: 'diego.mamani@sistemas.edu.bo', password: '7777777sisINF' });
    const [user] = await db.query(`SELECT * FROM "users" WHERE email = 'diego.mamani@sistemas.edu.bo'`);
    expect(user).toMatchObject({
      role: 'universitario',
      student_code: '2019-45088',
      must_change_password: true,
      firebase_uid: account.uid,
    });
  });

  it('añade un número cuando dos estudiantes dan el mismo correo', async () => {
    await post({ rows: [row()], period: '2026-II', dryRun: false }).expect(200);
    const res = await post({
      rows: [row({ carnet: '8888888' }), row({ carnet: '9999999' })],
      period: '2026-II',
      dryRun: false,
    }).expect(200);
    expect(res.body.rows.map((r: { email: string }) => r.email)).toEqual([
      'diego.mamani2@sistemas.edu.bo',
      'diego.mamani3@sistemas.edu.bo',
    ]);
    expect(res.body.rows[0].emailAdjusted).toBe(true);
  });

  it('marca por fila los datos inválidos y crea solo las válidas', async () => {
    const res = await post({
      rows: [
        row({ nombres: 'Ana', apellidos: 'Quispe', carnet: '1111111', codigo: '2020-11111' }),
        row({ nombres: 'Luis', apellidos: 'Rojas', carnet: '1111111' }),
        row({ nombres: 'Eva', apellidos: 'Soto', carnet: '12' }),
        row({ nombres: 'Rosa', apellidos: 'Lima', carnet: '3333333', codigo: '2020-11111' }),
        row({ nombres: 'Pedro', apellidos: 'Cruz', carnet: '4444444', codigo: 'abc' }),
      ],
      period: '2026-II',
      dryRun: false,
    }).expect(200);

    expect(res.body.rows.map((r: { status: string }) => r.status)).toEqual([
      'created',
      'invalid',
      'invalid',
      'invalid',
      'invalid',
    ]);
    expect(res.body.rows[1].errors[0]).toMatch(/Carnet repetido/);
    expect(res.body.rows[2].errors[0]).toMatch(/Carnet inválido/);
    expect(res.body.rows[3].errors[0]).toMatch(/Código repetido/);
    expect(res.body.rows[4].errors[0]).toMatch(/formato/);
    expect(fake.accounts.size).toBe(1);
  });

  it('rechaza correos y códigos que ya existen', async () => {
    await post({ rows: [row({ codigo: '2019-45088' })], period: '2026-II', dryRun: false }).expect(200);
    const res = await post({
      rows: [row({ nombres: 'Otro', apellidos: 'Nombre', carnet: '5555555', codigo: '2019-45088' })],
      period: '2026-II',
    }).expect(200);
    expect(res.body.rows[0].errors[0]).toMatch(/ya está asignado/);
  });

  it('registra la tesis con el asesor de la fila o el asesor por defecto', async () => {
    const res = await post({
      rows: [
        row({ titulo: 'Modelo predictivo de deserción', linea: 'Ciencia de datos', asesor: 'Carla.Meneses@sistemas.edu.bo' }),
        row({
          nombres: 'Ana',
          apellidos: 'Quispe',
          carnet: '1111111',
          titulo: 'Detección de intrusiones en redes',
          linea: 'Ciberseguridad',
          modalidad: 'Trabajo de investigación',
        }),
        row({ nombres: 'Sin', apellidos: 'Tesis', carnet: '2222222' }),
      ],
      period: '2026-II',
      defaultAdvisorId: carlaId,
      dryRun: false,
    }).expect(200);

    expect(res.body.rows.flatMap((r: { errors: string[] }) => r.errors)).toEqual([]);
    expect(res.body.summary).toMatchObject({ created: 3, invalid: 0 });
    const theses = await db.query(
      `SELECT t.title, t.modality, t.period, tt.role, tt.tutor_id FROM theses t
         LEFT JOIN thesis_tutors tt ON tt.thesis_id = t.id ORDER BY t.created_at`,
    );
    expect(theses).toHaveLength(2);
    expect(theses[0]).toMatchObject({ modality: 'tesis', period: '2026-II', role: 'asesor', tutor_id: carlaId });
    expect(theses[1]).toMatchObject({ modality: 'trabajo_investigacion', role: 'asesor', tutor_id: carlaId });
  });

  it('valida la tesis y el asesor', async () => {
    const res = await post({
      rows: [
        row({ asesor: 'carla.meneses@sistemas.edu.bo' }),
        row({ nombres: 'Ana', carnet: '1111111', titulo: 'Un título válido', linea: 'IA', asesor: 'nadie@sistemas.edu.bo' }),
        row({ nombres: 'Eva', carnet: '2222222', titulo: 'Un título válido' }),
        row({ nombres: 'Rosa', carnet: '3333333', titulo: 'Un título válido', linea: 'IA', modalidad: 'doctorado' }),
      ],
      period: '2026-II',
    }).expect(200);
    const errors = res.body.rows.map((r: { errors: string[] }) => r.errors.join(' | '));
    expect(errors[0]).toMatch(/indica también el título/);
    expect(errors[1]).toMatch(/no es un docente activo/);
    expect(errors[2]).toMatch(/línea/);
    expect(errors[3]).toMatch(/Modalidad no válida/);
  });

  it('respeta el cupo del asesor contando también las filas del mismo archivo', async () => {
    // El cupo en las pruebas es 2.
    const tesis = (n: number) =>
      row({
        nombres: `Estudiante${['A', 'B', 'C'][n]}`,
        apellidos: 'Prueba',
        carnet: `100000${n}`,
        titulo: `Título de la tesis ${n}`,
        linea: 'IA',
        asesor: 'carla.meneses@sistemas.edu.bo',
      });
    const res = await post({ rows: [tesis(0), tesis(1), tesis(2)], period: '2026-II', dryRun: false }).expect(200);
    expect(res.body.rows.map((r: { status: string }) => r.status)).toEqual(['created', 'created', 'invalid']);
    expect(res.body.rows[2].errors[0]).toMatch(/máximo de 2 tesis/);
  });

  it('si ya existe una cuenta de Firebase con el correo, la fila falla sin dejar usuario', async () => {
    await fake.createAccount({ email: 'diego.mamani@sistemas.edu.bo', password: 'otra-clave', name: 'Otro' });
    const res = await post({ rows: [row()], period: '2026-II', dryRun: false }).expect(200);
    expect(res.body.rows[0]).toMatchObject({ status: 'failed' });
    expect(res.body.rows[0].errors[0]).toMatch(/cuenta de Firebase/);
    expect(await db.query(`SELECT count(*)::int AS n FROM "users" WHERE email = 'diego.mamani@sistemas.edu.bo'`)).toEqual([{ n: 0 }]);
  });

  describe('cambio obligatorio de contraseña', () => {
    let student: string;

    beforeEach(async () => {
      await post({ rows: [row()], period: '2026-II', dryRun: false }).expect(200);
      const [account] = [...fake.accounts.values()];
      student = token(account.uid, account.email, true, account.name);
    });

    it('el perfil avisa y el resto de la API queda bloqueada', async () => {
      const me = await http().get('/api/auth/me').set(bearer(student)).expect(200);
      expect(me.body).toMatchObject({ role: 'universitario', mustChangePassword: true });

      const blocked = await http().get('/api/tasks').set(bearer(student)).expect(403);
      expect(blocked.body.code).toBe('PASSWORD_CHANGE_REQUIRED');
      await http().get('/api/theses/mine').set(bearer(student)).expect(403);
    });

    it('cambia la contraseña en Firebase y levanta el bloqueo', async () => {
      await http().get('/api/auth/me').set(bearer(student));
      await http().post('/api/auth/password').set(bearer(student)).send({ newPassword: 'Nueva-clave-2026' }).expect(204);

      expect([...fake.accounts.values()][0].password).toBe('Nueva-clave-2026');
      const me = await http().get('/api/auth/me').set(bearer(student)).expect(200);
      expect(me.body.mustChangePassword).toBe(false);
      await http().get('/api/tasks').set(bearer(student)).expect(200);
    });

    it('rechaza contraseñas débiles, la provisional o el correo', async () => {
      const change = (newPassword: string) =>
        http().post('/api/auth/password').set(bearer(student)).send({ newPassword });
      await change('corta').expect(400);
      await change('7777777sisINF').expect(400);
      await change('diego.mamani').expect(400);
      expect([...fake.accounts.values()][0].password).toBe('7777777sisINF');
      const me = await http().get('/api/auth/me').set(bearer(student));
      expect(me.body.mustChangePassword).toBe(true);
    });
  });
});
