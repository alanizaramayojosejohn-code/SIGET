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
};

const pdf = () => Buffer.from('%PDF-1.4\ncontenido\n%%EOF');
const days = (n: number) => new Date(Date.now() + n * 86_400_000).toISOString();

interface Aviso {
  id: string;
  kind: string;
  title: string;
  detail: string;
  link: string | null;
  readAt: string | null;
}

describe('Notificaciones (e2e)', () => {
  let app: Awaited<ReturnType<typeof createTestApp>>['app'];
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
    thesisId = (
      await http()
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
        .expect(201)
    ).body.id;
  });

  afterAll(async () => {
    await app.close();
  });

  const inbox = async (who: string, qs = '') =>
    (await http().get(`/api/notifications${qs}`).set(bearer(who)).expect(200)).body as {
      data: Aviso[];
      total: number;
      unread: number;
    };

  it('avisa al docente que lo asignaron como tutor', async () => {
    const box = await inbox(T.carla);
    expect(box.unread).toBe(1);
    expect(box.data[0]).toMatchObject({ kind: 'asignacion', title: 'Te asignaron como asesor principal', link: '/mis-estudiantes' });
    expect(box.data[0].detail).toContain('Diego Mamani Peralta');
    expect((await inbox(T.admin)).total).toBe(0); // quien hizo el cambio no se avisa a sí mismo
  });

  it('sigue el ciclo de una tarea: asignada, entregada como avance y revisada', async () => {
    // Con el tema aprobado se abre el perfil, donde cae el avance de la entrega.
    await http().patch(`/api/theses/${thesisId}`).set(bearer(T.carla)).send({ estado: 'tema_aprobado' }).expect(200);
    const assignment = await http()
      .post('/api/assignments')
      .set(bearer(T.carla))
      .send({ title: 'Capítulo II', dueAt: days(5), thesisIds: [thesisId] })
      .expect(201);
    const taskId = assignment.body.tasks[0].id as string;

    let diego = await inbox(T.diego);
    expect(diego.data[0]).toMatchObject({ kind: 'tarea', title: 'Nueva tarea: Capítulo II', link: `/tareas/${taskId}` });

    const avance = await http()
      .post(`/api/theses/${thesisId}/documents/perfil/advances`)
      .set(bearer(T.diego))
      .field('taskId', taskId)
      .attach('file', pdf(), 'avance.pdf')
      .expect(201);
    const carla = await inbox(T.carla);
    expect(carla.data[0]).toMatchObject({
      kind: 'entrega',
      title: 'Nuevo avance del perfil',
      link: `/mis-estudiantes/${thesisId}`,
    });
    expect(carla.data[0].detail).toBe('Diego Mamani Peralta · v1');

    // Una sola notificación al cerrar la revisión, no una por observación.
    await http()
      .post(`/api/theses/advances/${avance.body.id}/review`)
      .set(bearer(T.carla))
      .send({ decision: 'observado', comment: 'Falta el marco teórico' })
      .expect(200);
    diego = await inbox(T.diego);
    expect(diego.data[0]).toMatchObject({
      kind: 'revision',
      title: 'Tu avance del perfil tiene observaciones',
      link: '/mi-proyecto',
    });
  });

  it('avisa al estudiante de los cambios de estado y de las reuniones', async () => {
    await http().patch(`/api/theses/${thesisId}`).set(bearer(T.carla)).send({ estado: 'en_desarrollo' }).expect(200);
    await http()
      .post('/api/events')
      .set(bearer(T.carla))
      .send({ kind: 'reunion', title: 'Seguimiento', startsAt: days(2), location: 'Oficina 3', thesisId })
      .expect(201);

    const box = await inbox(T.diego);
    expect(box.data.map((n) => n.kind)).toEqual(['reunion', 'estado']);
    expect(box.data[1].title).toBe('Tu tesis pasó a «En desarrollo»');
    expect(box.data[0].detail).toContain('Oficina 3');
    expect((await inbox(T.mariana)).total).toBe(0);
  });

  it('marca como leídas una o todas, solo las propias', async () => {
    await http().patch(`/api/theses/${thesisId}`).set(bearer(T.carla)).send({ estado: 'en_desarrollo' }).expect(200);
    await http().patch(`/api/theses/${thesisId}`).set(bearer(T.carla)).send({ estado: 'en_revision' }).expect(200);

    let box = await inbox(T.diego);
    expect(box.unread).toBe(2);
    const [first] = box.data;

    await http().post(`/api/notifications/${first.id}/read`).set(bearer(T.mariana)).expect(404);
    const read = await http().post(`/api/notifications/${first.id}/read`).set(bearer(T.diego)).expect(200);
    expect(read.body.readAt).not.toBeNull();
    await http().post(`/api/notifications/${first.id}/read`).set(bearer(T.diego)).expect(200); // idempotente

    box = await inbox(T.diego, '?noLeidas=true');
    expect(box).toMatchObject({ unread: 1, total: 1 });

    expect((await http().post('/api/notifications/read-all').set(bearer(T.diego)).expect(200)).body).toEqual({ updated: 1 });
    expect((await inbox(T.diego)).unread).toBe(0);
  });

  it('no deja rastro en la auditoría', async () => {
    const rows = await db.query(`SELECT count(*)::int AS n FROM audit_log WHERE entity = 'notifications'`);
    expect(rows).toEqual([{ n: 0 }]);
  });
});
