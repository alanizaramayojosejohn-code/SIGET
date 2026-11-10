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
  mariana: token('s2', 'mariana@sistemas.edu.bo', true, 'Mariana Huanca'),
  carla: token('d1', 'carla@sistemas.edu.bo', true, 'Carla Meneses'),
};

describe('Historial de cambios (e2e)', () => {
  let app: INestApplication;
  let db: DataSource;
  let http: Awaited<ReturnType<typeof createTestApp>>['http'];
  const ids: Record<string, string> = {};
  let thesisId: string;

  beforeAll(async () => {
    ({ app, db, http } = await createTestApp());
  });

  beforeEach(async () => {
    await resetDatabase(db);
    for (const [name, t] of Object.entries(T)) {
      ids[name] = (await http().get('/api/auth/me').set(bearer(t))).body.id;
    }
    await http().patch(`/api/users/${ids.carla}`).set(bearer(T.admin)).send({ role: 'docente' }).expect(200);
    const res = await http()
      .post('/api/theses')
      .set(bearer(T.admin))
      .send({
        studentId: ids.diego,
        title: 'Modelo predictivo de deserción universitaria',
        line: 'Ciencia de datos',
        modality: 'tesis',
        period: '2026-II',
        tutors: [{ tutorId: ids.carla, role: 'asesor' }],
      })
      .expect(201);
    thesisId = res.body.id;
  });

  afterAll(async () => {
    await app.close();
  });

  const history = (who: string, query = '') =>
    http().get(`/api/theses/${thesisId}/history${query}`).set(bearer(who));

  it('registra el alta de la tesis con quién la hizo', async () => {
    const res = await history(T.admin, '?entity=theses').expect(200);
    expect(res.body.items).toHaveLength(1);
    expect(res.body.items[0]).toMatchObject({
      action: 'create',
      entity: 'theses',
      actor: { id: ids.admin, name: 'Coordinación', role: 'administrador' },
    });
    expect(res.body.items[0].changes.title).toEqual({ from: null, to: 'Modelo predictivo de deserción universitaria' });
  });

  it('guarda cada cambio de tema con el valor anterior, el nuevo y el autor', async () => {
    await http().patch(`/api/theses/${thesisId}`).set(bearer(T.admin)).send({ title: 'Tema corregido de la tesis' }).expect(200);

    const res = await history(T.admin, '?entity=theses').expect(200);
    const [latest, created] = res.body.items;
    expect(created.action).toBe('create');
    expect(latest).toMatchObject({ action: 'update', actor: { id: ids.admin } });
    expect(latest.changes).toEqual({
      title: { from: 'Modelo predictivo de deserción universitaria', to: 'Tema corregido de la tesis' },
    });
  });

  it('atribuye el cambio de estado al asesor que lo hizo', async () => {
    await http().patch(`/api/theses/${thesisId}`).set(bearer(T.carla)).send({ status: 'en_desarrollo' }).expect(200);

    const res = await history(T.admin, '?entity=theses').expect(200);
    expect(res.body.items[0]).toMatchObject({ action: 'update', actor: { id: ids.carla, role: 'docente' } });
    expect(res.body.items[0].changes).toEqual({ status: { from: 'propuesta', to: 'en_desarrollo' } });
  });

  it('no registra un guardado sin cambios reales', async () => {
    await http().patch(`/api/theses/${thesisId}`).set(bearer(T.admin)).send({ title: 'Modelo predictivo de deserción universitaria' }).expect(200);
    const res = await history(T.admin, '?entity=theses').expect(200);
    expect(res.body.items).toHaveLength(1);
  });

  it('incluye los tutores asignados y quitados', async () => {
    await http().delete(`/api/theses/${thesisId}/tutors/${ids.carla}`).set(bearer(T.admin)).expect(204);
    const res = await history(T.admin, '?entity=thesis_tutors').expect(200);
    expect(res.body.items.map((i: { action: string }) => i.action)).toEqual(['delete', 'create']);
  });

  it('el estudiante dueño y su asesor ven el historial; otro estudiante no', async () => {
    await history(T.diego).expect(200);
    await history(T.carla).expect(200);
    await history(T.mariana).expect(403);
  });

  it('quien no es coordinación no ve datos de usuarios ni de evaluación', async () => {
    const res = await history(T.diego).expect(200);
    expect(res.body.items.every((i: { entity: string }) => ['theses', 'thesis_tutors'].includes(i.entity))).toBe(true);
  });

  it('el historial global es solo para administración y filtra por autor', async () => {
    await http().get('/api/audit').set(bearer(T.diego)).expect(403);
    const res = await http().get(`/api/audit?actorId=${ids.admin}&entity=theses`).set(bearer(T.admin)).expect(200);
    expect(res.body.total).toBeGreaterThan(0);
    expect(res.body.items.every((i: { actor: { id: string } }) => i.actor.id === ids.admin)).toBe(true);
  });

  it('registra el cambio de rol de un usuario y no el último acceso', async () => {
    const res = await http().get(`/api/audit?entity=users&entityId=${ids.carla}`).set(bearer(T.admin)).expect(200);
    const roleChange = res.body.items.find((i: { action: string }) => i.action === 'update');
    expect(roleChange.changes).toEqual({ role: { from: 'universitario', to: 'docente' } });
    expect(JSON.stringify(res.body)).not.toContain('lastAccessAt');
  });

  it('el historial no se puede editar ni borrar', async () => {
    await expect(db.query('UPDATE "audit_log" SET "entity" = \'x\'')).rejects.toThrow();
    await expect(db.query('DELETE FROM "audit_log"')).rejects.toThrow();
  });
});
