import { vi } from 'vitest';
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

const days = (n: number, hour = 10) => {
  const d = new Date(Date.now() + n * 86_400_000);
  d.setUTCHours(hour, 0, 0, 0);
  return d.toISOString();
};
const pdf = () => Buffer.from('%PDF-1.4\nx\n%%EOF');

describe('Cronograma (e2e)', () => {
  let app: Awaited<ReturnType<typeof createTestApp>>['app'];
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

  const createEvent = (who: string, body: Record<string, unknown>) =>
    http().post('/api/events').set(bearer(who)).send(body);

  const meeting = (who = T.carla, over: Record<string, unknown> = {}) =>
    createEvent(who, {
      kind: 'reunion',
      title: 'Reunión de seguimiento',
      startsAt: days(2),
      location: 'Oficina de asesoría',
      thesisId: thesis.diego,
      ...over,
    });

  const milestone = (over: Record<string, unknown> = {}) =>
    createEvent(T.admin, { kind: 'hito', title: 'Cierre de informes finales', startsAt: days(14), ...over });

  const schedule = async (who: string, qs = '') =>
    (await http().get(`/api/schedule${qs}`).set(bearer(who)).expect(200)).body.data as {
      kind: string;
      title: string;
      detail: string;
      startsAt: string;
      ref: { type: string; id: string };
      createdBy?: { id: string; name: string } | null;
    }[];

  describe('crear eventos', () => {
    it('el docente cita a un estudiante que tutora', async () => {
      const res = await meeting().expect(201);
      expect(res.body).toMatchObject({
        kind: 'reunion',
        title: 'Reunión de seguimiento',
        location: 'Oficina de asesoría',
        thesis: { id: thesis.diego, studentName: 'Diego Mamani Peralta' },
        createdBy: { name: 'Carla Meneses' },
      });
    });

    it('un docente no cita a estudiantes ajenos; el administrador sí', async () => {
      await meeting(T.carla, { thesisId: thesis.mariana }).expect(403);
      await meeting(T.admin, { thesisId: thesis.mariana }).expect(201);
    });

    it('solo el administrador crea hitos, y son globales', async () => {
      const res = await milestone().expect(201);
      expect(res.body).toMatchObject({ kind: 'hito', thesis: null });
      await createEvent(T.carla, { kind: 'hito', title: 'Intento', startsAt: days(3) }).expect(403);
      await milestone({ thesisId: thesis.diego }).expect(400);
    });

    it('estudiantes y jurado no crean eventos', async () => {
      await meeting(T.diego).expect(403);
      await meeting(T.raul).expect(403);
    });

    it('valida los datos', async () => {
      await meeting(T.carla, { thesisId: undefined }).expect(400);
      await meeting(T.carla, { thesisId: '0190a1b2-0000-7000-8000-000000000000' }).expect(400);
      await meeting(T.carla, { title: 'ab' }).expect(400);
      await meeting(T.carla, { startsAt: 'pronto' }).expect(400);
      await meeting(T.carla, { kind: 'fiesta' }).expect(400);
      await meeting(T.carla, { extra: true }).expect(400);
    });

    it('la base de datos impide un hito con tesis o una reunión sin ella', async () => {
      const insert = (kind: string, thesisId: string | null) =>
        db.query(
          `INSERT INTO events (id, kind, title, starts_at, thesis_id, created_by) VALUES (gen_random_uuid(), $1, 'x', now(), $2, $3)`,
          [kind, thesisId, ids.admin],
        );
      await expect(insert('hito', thesis.diego)).rejects.toThrow();
      await expect(insert('reunion', null)).rejects.toThrow();
    });
  });

  describe('editar y eliminar', () => {
    it('el creador edita y elimina; otro docente no; el administrador sí', async () => {
      const { id } = (await meeting().expect(201)).body;
      const patch = (who: string, body: object) => http().patch(`/api/events/${id}`).set(bearer(who)).send(body);

      const edited = await patch(T.carla, { title: 'Reunión reprogramada', startsAt: days(4) }).expect(200);
      expect(edited.body.title).toBe('Reunión reprogramada');
      await patch(T.hernan, { title: 'Intento ajeno' }).expect(403);
      await patch(T.admin, { location: 'Aula virtual' }).expect(200);
      await patch(T.diego, { title: 'No puedo' }).expect(403);
      await patch(T.carla, { kind: 'hito' }).expect(400);
      await patch(T.carla, { thesisId: thesis.mariana }).expect(400);

      await http().delete(`/api/events/${id}`).set(bearer(T.hernan)).expect(403);
      await http().delete(`/api/events/${id}`).set(bearer(T.carla)).expect(204);
      await http().delete(`/api/events/${id}`).set(bearer(T.carla)).expect(404);
      await patch(T.carla, { title: 'Ya no existe' }).expect(404);
    });
  });

  describe('cronograma por rol', () => {
    let taskId: string;

    beforeEach(async () => {
      await meeting().expect(201); // Carla ↔ Diego
      await meeting(T.hernan, { thesisId: thesis.mariana, title: 'Reunión con Mariana' }).expect(201);
      await milestone().expect(201);
      const a = await http()
        .post('/api/assignments')
        .set(bearer(T.carla))
        .send({ title: 'Capítulo II', dueAt: days(5), thesisIds: [thesis.diego] })
        .expect(201);
      taskId = a.body.tasks[0].id;
    });

    it('el estudiante ve sus reuniones, los hitos y sus entregas abiertas, en orden', async () => {
      const items = await schedule(T.diego);
      expect(items.map((i) => [i.kind, i.title])).toEqual([
        ['reunion', 'Reunión de seguimiento'],
        ['entrega', 'Entrega: Capítulo II'],
        ['hito', 'Cierre de informes finales'],
      ]);
      expect(items[1]).toMatchObject({ detail: 'Carla Meneses', ref: { type: 'task', id: taskId } });
      expect(items[0].createdBy).toMatchObject({ name: 'Carla Meneses' });
      expect(items[1].createdBy).toBeUndefined();
      expect(items.map((i) => i.startsAt)).toEqual(items.map((i) => i.startsAt).sort());
    });

    it('el estudiante no ve las reuniones de otros', async () => {
      const titles = (await schedule(T.mariana)).map((i) => i.title);
      expect(titles).toEqual(['Reunión con Mariana', 'Cierre de informes finales']);
    });

    it('el docente ve sus reuniones, los hitos y los vencimientos de sus entregas', async () => {
      const items = await schedule(T.carla);
      expect(items.map((i) => [i.kind, i.title])).toEqual([
        ['reunion', 'Reunión de seguimiento'],
        ['entrega', 'Vence: Capítulo II'],
        ['hito', 'Cierre de informes finales'],
      ]);
      expect(items[1].detail).toBe('1 estudiante sin entregar');
      expect((await schedule(T.hernan)).map((i) => i.title)).toEqual(['Reunión con Mariana', 'Cierre de informes finales']);
    });

    it('el jurado solo ve los hitos y el administrador, todos los eventos', async () => {
      expect((await schedule(T.raul)).map((i) => i.kind)).toEqual(['hito']);
      expect((await schedule(T.admin)).map((i) => i.kind).sort()).toEqual(['hito', 'reunion', 'reunion']);
    });

    it('la entrega deja de aparecer al entregar y vuelve si queda observada', async () => {
      // Con el tema aprobado se abre el perfil; el avance responde a la entrega.
      await http().patch(`/api/theses/${thesis.diego}`).set(bearer(T.admin)).send({ estado: 'tema_aprobado' }).expect(200);
      await http()
        .post(`/api/theses/${thesis.diego}/documents/perfil/advances`)
        .set(bearer(T.diego))
        .field('taskId', taskId)
        .attach('file', pdf(), 'a.pdf')
        .expect(201);
      expect((await schedule(T.diego)).map((i) => i.kind)).not.toContain('entrega');
      expect((await schedule(T.carla)).map((i) => i.kind)).not.toContain('entrega');

      await db.query(`UPDATE tasks SET status = 'observado' WHERE id = $1`, [taskId]);
      expect((await schedule(T.diego)).map((i) => i.kind)).toContain('entrega');
    });

    it('el detalle cuenta a los estudiantes que faltan por entregar', async () => {
      await http()
        .post('/api/assignments')
        .set(bearer(T.admin))
        .send({ title: 'Plan común', dueAt: days(6), thesisIds: [thesis.diego, thesis.mariana] })
        .expect(201);
      // Lo creó el administrador: no aparece en el cronograma de Carla.
      expect((await schedule(T.carla)).filter((i) => i.kind === 'entrega')).toHaveLength(1);
      expect((await schedule(T.diego)).filter((i) => i.kind === 'entrega')).toHaveLength(2);
    });
  });

  describe('rango de fechas', () => {
    it('por defecto muestra desde ahora hasta 60 días', async () => {
      await milestone({ title: 'Cerca', startsAt: days(10) }).expect(201);
      await milestone({ title: 'Muy lejos', startsAt: days(90) }).expect(201);
      await milestone({ title: 'Ya pasó', startsAt: days(-3) }).expect(201);
      expect((await schedule(T.diego)).map((i) => i.title)).toEqual(['Cerca']);
    });

    it('acepta un rango explícito', async () => {
      await milestone({ title: 'Ya pasó', startsAt: days(-3) }).expect(201);
      await milestone({ title: 'Muy lejos', startsAt: days(90) }).expect(201);
      const qs = `?desde=${encodeURIComponent(days(-10))}&hasta=${encodeURIComponent(days(100))}`;
      expect((await schedule(T.diego, qs)).map((i) => i.title)).toEqual(['Ya pasó', 'Muy lejos']);
    });

    it('rechaza rangos inválidos', async () => {
      const get = (qs: string) => http().get(`/api/schedule${qs}`).set(bearer(T.diego));
      await get(`?desde=${encodeURIComponent(days(5))}&hasta=${encodeURIComponent(days(1))}`).expect(400);
      await get(`?desde=${encodeURIComponent(days(0))}&hasta=${encodeURIComponent(days(400))}`).expect(400);
      await get('?desde=ayer').expect(400);
    });
  });
});
