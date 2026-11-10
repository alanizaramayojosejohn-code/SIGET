import { vi } from 'vitest';
import type { INestApplication } from '@nestjs/common';
import type { DataSource } from 'typeorm';
import { bearer, createTestApp, resetDatabase, token } from './helpers.js';

vi.hoisted(() => {
  process.env.BOOTSTRAP_ADMIN_EMAIL = 'admin@sistemas.edu.bo';
});

const T = {
  admin: token('a1', 'admin@sistemas.edu.bo', true, 'Coordinación'),
  diego: token('s1', 'diego@sistemas.edu.bo', true, 'Diego Mamani Peralta'),
  carla: token('d1', 'carla@sistemas.edu.bo', true, 'Carla Meneses'),
};

describe('Catálogos (e2e)', () => {
  let app: INestApplication;
  let db: DataSource;
  let http: Awaited<ReturnType<typeof createTestApp>>['http'];
  const ids: Record<string, string> = {};

  beforeAll(async () => {
    ({ app, db, http } = await createTestApp());
  });

  beforeEach(async () => {
    await resetDatabase(db);
    for (const [name, t] of Object.entries(T)) {
      ids[name] = (await http().get('/api/auth/me').set(bearer(t))).body.id;
    }
    await http().patch(`/api/users/${ids.carla}`).set(bearer(T.admin)).send({ role: 'docente' }).expect(200);
  });

  afterAll(async () => {
    await app.close();
  });

  const admin = () => bearer(T.admin);
  const createLine = (name: string, who = T.admin) => http().post('/api/catalogs/lines').set(bearer(who)).send({ name });
  const createThesis = (line: string) =>
    http()
      .post('/api/theses')
      .set(admin())
      .send({ studentId: ids.diego, title: 'Modelo predictivo de deserción', line, modality: 'tesis', period: '2026-II' })
      .expect(201);

  describe('líneas de investigación', () => {
    it('el administrador las crea; cualquiera las lista en orden alfabético', async () => {
      await createLine('  Ingeniería   de software ').expect(201);
      await createLine('Ciencia de datos').expect(201);
      const res = await http().get('/api/catalogs/lines').set(bearer(T.diego)).expect(200);
      expect(res.body.map((l: { name: string }) => l.name)).toEqual(['Ciencia de datos', 'Ingeniería de software']);
      expect(res.body[0]).toMatchObject({ active: true, theses: 0 });
    });

    it('solo el administrador las gestiona y no admite duplicados', async () => {
      await createLine('Redes', T.carla).expect(403);
      await createLine('Redes').expect(201);
      await createLine('  REDES ').expect(409);
      await createLine('x').expect(400);
    });

    it('cuenta las tesis de cada línea y al renombrar actualiza las tesis', async () => {
      const line = (await createLine('Ciencia de datos').expect(201)).body;
      const thesis = (await createThesis('ciencia de datos')).body;

      let list = (await http().get('/api/catalogs/lines').set(admin()).expect(200)).body;
      expect(list[0].theses).toBe(1);

      const renamed = await http().patch(`/api/catalogs/lines/${line.id}`).set(admin()).send({ name: 'Analítica de datos' }).expect(200);
      expect(renamed.body).toMatchObject({ name: 'Analítica de datos', theses: 1 });
      expect((await http().get(`/api/theses/${thesis.id}`).set(admin()).expect(200)).body.line).toBe('Analítica de datos');

      list = (await http().get('/api/catalogs/lines?active=true').set(admin()).expect(200)).body;
      expect(list).toHaveLength(1);
    });

    it('una línea con tesis no se borra, se desactiva', async () => {
      const used = (await createLine('Ciencia de datos').expect(201)).body;
      const free = (await createLine('Redes').expect(201)).body;
      await createThesis('Ciencia de datos');

      await http().delete(`/api/catalogs/lines/${used.id}`).set(admin()).expect(409);
      await http().patch(`/api/catalogs/lines/${used.id}`).set(admin()).send({ active: false }).expect(200);
      await http().delete(`/api/catalogs/lines/${free.id}`).set(admin()).expect(204);

      const active = (await http().get('/api/catalogs/lines?active=true').set(admin()).expect(200)).body;
      expect(active).toEqual([]);
      const inactive = (await http().get('/api/catalogs/lines?active=false').set(admin()).expect(200)).body;
      expect(inactive.map((l: { name: string }) => l.name)).toEqual(['Ciencia de datos']);
    });
  });

  describe('periodos académicos', () => {
    const createPeriod = (body: Record<string, unknown>) => http().post('/api/catalogs/periods').set(admin()).send(body);

    it('crea periodos y mantiene uno solo vigente', async () => {
      const a = (await createPeriod({ code: '2026-I', startsOn: '2026-03-01', endsOn: '2026-07-20', current: true }).expect(201)).body;
      const b = (await createPeriod({ code: '2026-II', startsOn: '2026-08-01', endsOn: '2026-12-20' }).expect(201)).body;

      await http().patch(`/api/catalogs/periods/${b.id}`).set(admin()).send({ current: true }).expect(200);
      const list = (await http().get('/api/catalogs/periods').set(bearer(T.diego)).expect(200)).body;
      expect(list.map((p: { code: string; current: boolean }) => [p.code, p.current])).toEqual([
        ['2026-II', true],
        ['2026-I', false],
      ]);
      expect(list[1].id).toBe(a.id);
    });

    it('valida formato, fechas, duplicados y permisos', async () => {
      await createPeriod({ code: '2026-III', startsOn: '2026-03-01', endsOn: '2026-07-20' }).expect(400);
      await createPeriod({ code: '2026-I', startsOn: '2026-07-20', endsOn: '2026-03-01' }).expect(400);
      await createPeriod({ code: '2026-I', startsOn: '2026-03-01', endsOn: '2026-07-20' }).expect(201);
      await createPeriod({ code: '2026-I', startsOn: '2026-03-02', endsOn: '2026-07-21' }).expect(409);
      await http()
        .post('/api/catalogs/periods')
        .set(bearer(T.carla))
        .send({ code: '2027-I', startsOn: '2027-03-01', endsOn: '2027-07-20' })
        .expect(403);
    });
  });
});
