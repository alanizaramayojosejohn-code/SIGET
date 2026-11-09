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
  hernan: token('d2', 'hernan@sistemas.edu.bo', true, 'Hernán Cáceres'),
  raul: token('j1', 'raul@sistemas.edu.bo', true, 'Raúl Ticona'),
};

const pdf = (extra = 'contenido') => Buffer.from(`%PDF-1.4\n${extra}\n%%EOF`);
const days = (n: number) => new Date(Date.now() + n * 86_400_000).toISOString();

describe('Revisión y observaciones (e2e)', () => {
  let app: INestApplication;
  let db: DataSource;
  let http: Awaited<ReturnType<typeof createTestApp>>['http'];
  const ids: Record<string, string> = {};
  const thesis: Record<string, string> = {};

  beforeAll(async () => {
    ({ app, db, http } = await createTestApp());
  });

  beforeEach(async () => {
    await resetDatabase(db);
    for (const [name, t] of Object.entries(T)) {
      ids[name] = (await http().get('/api/auth/me').set(bearer(t))).body.id;
    }
    const role = (who: string, r: string) =>
      http().patch(`/api/users/${ids[who]}`).set(bearer(T.admin)).send({ role: r }).expect(200);
    await role('carla', 'docente');
    await role('hernan', 'docente');
    await role('raul', 'jurado');

    const mk = async (student: string, tutor: string) =>
      (
        await http()
          .post('/api/theses')
          .set(bearer(T.admin))
          .send({
            studentId: ids[student],
            title: `Tesis de ${student}`,
            line: 'Ciencia de datos',
            modality: 'tesis',
            period: '2026-II',
            tutors: [{ tutorId: ids[tutor], role: 'asesor' }],
          })
          .expect(201)
      ).body.id as string;
    thesis.diego = await mk('diego', 'carla');
    thesis.mariana = await mk('mariana', 'hernan');
  });

  afterAll(async () => {
    await resetDatabase(db);
    await app.close();
  });

  const submit = (taskId: string, who = T.diego, content = 'contenido') =>
    http().post(`/api/tasks/${taskId}/submissions`).set(bearer(who)).attach('file', pdf(content), 'avance.pdf');

  const review = (taskId: string, body: object, who = T.carla) =>
    http().post(`/api/tasks/${taskId}/review`).set(bearer(who)).send(body);

  /** Crea una entrega de Carla para Diego y devuelve el id de su tarea, sin subir nada aún. */
  async function pendingTask(title = 'Capítulo I') {
    const res = await http()
      .post('/api/assignments')
      .set(bearer(T.carla))
      .send({ title, dueAt: days(5), thesisIds: [thesis.diego] })
      .expect(201);
    return res.body.tasks[0].id as string;
  }

  /** Igual, pero el estudiante ya entregó (estado «entregado»). */
  async function deliveredTask(title?: string) {
    const taskId = await pendingTask(title);
    await submit(taskId).expect(201);
    return taskId;
  }

  const detail = async (taskId: string, who = T.diego) => (await http().get(`/api/tasks/${taskId}`).set(bearer(who)).expect(200)).body;

  describe('revisar una entrega', () => {
    it('aprueba: la tarea queda aprobada y se registra el dictamen', async () => {
      const taskId = await deliveredTask();
      const res = await review(taskId, { decision: 'aprobado', comment: 'Muy buen trabajo' }).expect(200);

      expect(res.body.status).toBe('aprobado');
      expect(res.body.reviews).toEqual([
        expect.objectContaining({
          decision: 'aprobado',
          comment: 'Muy buen trabajo',
          submissionVersion: 1,
          reviewer: expect.objectContaining({ name: 'Carla Meneses' }),
        }),
      ]);
      expect(res.body.observations).toEqual([]);
      expect(res.body.openObservations).toBe(0);
    });

    it('observa: guarda cada punto como observación pendiente', async () => {
      const taskId = await deliveredTask();
      const res = await review(taskId, {
        decision: 'observado',
        observations: ['Falta justificar la validación cruzada', '  Faltan métricas por clase  '],
      }).expect(200);

      expect(res.body.status).toBe('observado');
      expect(res.body.openObservations).toBe(2);
      expect(res.body.observations.map((o: { detail: string }) => o.detail)).toEqual([
        'Falta justificar la validación cruzada',
        'Faltan métricas por clase',
      ]);
      expect(res.body.observations[0]).toMatchObject({
        resolved: false,
        submissionVersion: 1,
        author: { name: 'Carla Meneses' },
      });
    });

    it('ciclo completo: observa, el estudiante corrige (v2) y se revisa de nuevo', async () => {
      const taskId = await deliveredTask();
      await review(taskId, { decision: 'observado', observations: ['Corrige el capítulo III'] }).expect(200);

      const v2 = await submit(taskId, T.diego, 'corregido').expect(201);
      expect(v2.body.version).toBe(2);
      expect((await detail(taskId)).status).toBe('entregado');

      const final = await review(taskId, { decision: 'aprobado' }).expect(200);
      expect(final.body.status).toBe('aprobado');
      expect(final.body.reviews.map((r: { decision: string; submissionVersion: number }) => [r.decision, r.submissionVersion])).toEqual([
        ['observado', 1],
        ['aprobado', 2],
      ]);
    });

    it('solo se revisa lo que está entregado', async () => {
      const pending = await pendingTask('Sin entregar');
      await review(pending, { decision: 'aprobado' }).expect(409);

      const taskId = await deliveredTask('Entregada');
      await review(taskId, { decision: 'aprobado' }).expect(200);
      await review(taskId, { decision: 'aprobado' }).expect(409);
      await review(taskId, { decision: 'observado', observations: ['Algo por corregir'] }).expect(409);
    });

    it('solo el creador de la entrega o un administrador revisan', async () => {
      const taskId = await deliveredTask();
      await review(taskId, { decision: 'aprobado' }, T.hernan).expect(403);
      await review(taskId, { decision: 'aprobado' }, T.diego).expect(403);
      await review(taskId, { decision: 'aprobado' }, T.raul).expect(403);
      await review(taskId, { decision: 'aprobado' }, T.admin).expect(200);
    });

    it('valida el cuerpo', async () => {
      const taskId = await deliveredTask();
      await review(taskId, { decision: 'quizás' }).expect(400);
      await review(taskId, { decision: 'observado' }).expect(400);
      await review(taskId, { decision: 'observado', observations: [] }).expect(400);
      await review(taskId, { decision: 'observado', observations: ['ab'] }).expect(400);
      await review(taskId, { decision: 'observado', observations: ['   ', '      '] }).expect(400);
      await review(taskId, { decision: 'aprobado', observations: ['No debería llevar'] }).expect(400);
      await review(taskId, { decision: 'aprobado', nota: 20 }).expect(400);
      await http().post('/api/tasks/no-uuid/review').set(bearer(T.carla)).send({ decision: 'aprobado' }).expect(400);
      await review('0190a1b2-0000-7000-8000-000000000000', { decision: 'aprobado' }).expect(404);

      // Nada de lo anterior modificó la tarea.
      expect((await detail(taskId)).status).toBe('entregado');
    });

    it('dos revisiones simultáneas: una entra y la otra recibe 409', async () => {
      const taskId = await deliveredTask();
      const [a, b] = await Promise.all([
        review(taskId, { decision: 'aprobado' }),
        review(taskId, { decision: 'observado', observations: ['Revisar el resumen'] }),
      ]);
      expect([a.status, b.status].sort((x, y) => x - y)).toEqual([200, 409]);
      expect(await db.query('SELECT count(*)::int AS n FROM "reviews"')).toEqual([{ n: 1 }]);
    });

    it('un estudiante no puede subir tras la aprobación', async () => {
      const taskId = await deliveredTask();
      await review(taskId, { decision: 'aprobado' }).expect(200);
      await submit(taskId).expect(409);
    });
  });

  describe('observaciones', () => {
    let taskId: string;

    beforeEach(async () => {
      taskId = await deliveredTask();
      await review(taskId, { decision: 'observado', observations: ['Primer punto', 'Segundo punto'] }).expect(200);
    });

    const list = (who: string, qs = '') => http().get(`/api/observations${qs}`).set(bearer(who));

    it('cada rol ve las que le corresponden', async () => {
      expect((await list(T.diego).expect(200)).body.total).toBe(2);
      expect((await list(T.carla).expect(200)).body.total).toBe(2);
      expect((await list(T.admin).expect(200)).body.total).toBe(2);
      expect((await list(T.mariana).expect(200)).body.total).toBe(0);
      expect((await list(T.hernan).expect(200)).body.total).toBe(0);
      expect((await list(T.raul).expect(200)).body.total).toBe(0);
    });

    it('filtra por estado, tarea, tesis y autor, y pagina', async () => {
      expect((await list(T.diego, '?resolved=false')).body.total).toBe(2);
      expect((await list(T.diego, '?resolved=true')).body.total).toBe(0);
      expect((await list(T.diego, `?taskId=${taskId}`)).body.total).toBe(2);
      expect((await list(T.diego, `?thesisId=${thesis.mariana}`)).body.total).toBe(0);
      expect((await list(T.diego, `?createdBy=${ids.carla}`)).body.total).toBe(2);
      expect((await list(T.diego, `?createdBy=${ids.hernan}`)).body.total).toBe(0);

      const page = await list(T.diego, '?limit=1&page=2').expect(200);
      expect(page.body).toMatchObject({ total: 2, page: 2, limit: 1 });
      expect(page.body.data).toHaveLength(1);
      await list(T.diego, '?resolved=quizas').expect(400);
      await list(T.diego, '?limit=500').expect(400);
      await list(T.diego, '?taskId=xyz').expect(400);
    });

    it('cada elemento trae la tarea, la versión y el autor', async () => {
      const [first] = (await list(T.diego).expect(200)).body.data;
      expect(first).toMatchObject({
        resolved: false,
        resolvedAt: null,
        submissionVersion: 1,
        task: { id: taskId, title: 'Capítulo I' },
        author: { id: ids.carla, name: 'Carla Meneses' },
      });
    });

    it('el estudiante levanta una observación y los contadores se actualizan', async () => {
      const [first] = (await list(T.diego).expect(200)).body.data;
      const res = await http().post(`/api/observations/${first.id}/resolve`).set(bearer(T.diego)).expect(200);
      expect(res.body.resolved).toBe(true);
      expect(res.body.resolvedAt).toBeTruthy();

      expect((await list(T.diego, '?resolved=false')).body.total).toBe(1);
      expect((await detail(taskId)).openObservations).toBe(1);
      const tasks = (await http().get('/api/tasks').set(bearer(T.diego)).expect(200)).body;
      expect(tasks.data[0].openObservations).toBe(1);
      // El listado no arrastra el detalle completo.
      expect(tasks.data[0].observations).toBeUndefined();
    });

    it('levantar dos veces es idempotente', async () => {
      const [first] = (await list(T.diego).expect(200)).body.data;
      const a = await http().post(`/api/observations/${first.id}/resolve`).set(bearer(T.diego)).expect(200);
      const b = await http().post(`/api/observations/${first.id}/resolve`).set(bearer(T.diego)).expect(200);
      expect(b.body.resolvedAt).toBe(a.body.resolvedAt);
    });

    it('solo el estudiante dueño la levanta', async () => {
      const [first] = (await list(T.diego).expect(200)).body.data;
      const resolve = (who: string) => http().post(`/api/observations/${first.id}/resolve`).set(bearer(who));
      await resolve(T.mariana).expect(403);
      await resolve(T.carla).expect(403);
      await resolve(T.admin).expect(403);
      await http().post('/api/observations/0190a1b2-0000-7000-8000-000000000000/resolve').set(bearer(T.diego)).expect(404);
      await http().post('/api/observations/xyz/resolve').set(bearer(T.diego)).expect(400);
    });

    it('el detalle de la tarea lo ven el estudiante y su tutor, con sus observaciones', async () => {
      for (const who of [T.diego, T.carla]) {
        const d = await detail(taskId, who);
        expect(d.observations).toHaveLength(2);
        expect(d.reviews).toHaveLength(1);
      }
    });

    it('al eliminar la entrega se borran revisiones y observaciones', async () => {
      const assignmentId = (await detail(taskId)).assignment.id;
      await http().delete(`/api/assignments/${assignmentId}`).set(bearer(T.carla)).expect(204);
      expect(await db.query('SELECT count(*)::int AS n FROM "reviews"')).toEqual([{ n: 0 }]);
      expect(await db.query('SELECT count(*)::int AS n FROM "observations"')).toEqual([{ n: 0 }]);
    });
  });
});
