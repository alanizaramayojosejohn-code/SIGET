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
  jorge: token('s3', 'jorge@sistemas.edu.bo', true, 'Jorge Luna'),
  carla: token('d1', 'carla@sistemas.edu.bo', true, 'Carla Meneses'),
  hernan: token('d2', 'hernan@sistemas.edu.bo', true, 'Hernán Cáceres'),
  lucia: token('d3', 'lucia@sistemas.edu.bo', true, 'Lucía Paredes'),
  edwin: token('d4', 'edwin@sistemas.edu.bo', true, 'Edwin Quispe'),
  raul: token('j1', 'raul@sistemas.edu.bo', true, 'Raúl Ticona'),
  sofia: token('j2', 'sofia@sistemas.edu.bo', true, 'Sofía Ninaja'),
};

describe('Designaciones: cupo de asesores y jurado (e2e)', () => {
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
    const role = (who: string, r: string) =>
      http().patch(`/api/users/${ids[who]}`).set(bearer(T.admin)).send({ role: r }).expect(200);
    for (const d of ['carla', 'hernan', 'lucia', 'edwin']) await role(d, 'docente');
    for (const j of ['raul', 'sofia']) await role(j, 'jurado');
  });

  afterAll(async () => {
    await resetDatabase(db);
    await app.close();
  });

  const admin = () => ({ Authorization: `Bearer ${T.admin}` });

  const createThesis = (student: string, tutors: { tutor: string; role: string }[] = []) =>
    http()
      .post('/api/theses')
      .set(admin())
      .send({
        studentId: ids[student],
        title: `Tesis de ${student}`,
        line: 'Ciencia de datos',
        modality: 'tesis',
        period: '2026-II',
        tutors: tutors.map((t) => ({ tutorId: ids[t.tutor], role: t.role })),
      });

  const setStatus = (thesisId: string, status: string) =>
    http().patch(`/api/theses/${thesisId}`).set(admin()).send({ status }).expect(200);

  /** Tesis de Diego con Carla de asesora, ya en revisión (lista para jurado). */
  async function readyThesis() {
    const id = (await createThesis('diego', [{ tutor: 'carla', role: 'asesor' }]).expect(201)).body.id as string;
    await setStatus(id, 'en_revision');
    return id;
  }

  const designate = (thesisId: string, body: Record<string, string>, who = T.admin) =>
    http().put(`/api/theses/${thesisId}/jury`).set(bearer(who)).send(body);

  const jury = (p: string, s: string, v: string) => ({ presidentId: ids[p], secretaryId: ids[s], vocalId: ids[v] });

  describe('cupo de asesoría', () => {
    it('un docente no supera el cupo como asesor principal', async () => {
      await createThesis('diego', [{ tutor: 'carla', role: 'asesor' }]).expect(201);
      await createThesis('mariana', [{ tutor: 'carla', role: 'asesor' }]).expect(201);

      // Cupo de pruebas = 2: la tercera asignación se rechaza, al crear o al asignar después.
      const r = await createThesis('jorge', [{ tutor: 'carla', role: 'asesor' }]);
      expect(r.status).toBe(409);
      expect(await db.query('SELECT count(*)::int AS n FROM "theses"')).toEqual([{ n: 2 }]);

      const jorge = (await createThesis('jorge').expect(201)).body.id;
      await http().put(`/api/theses/${jorge}/tutors/${ids.carla}`).set(admin()).send({ role: 'asesor' }).expect(409);
    });

    it('ser coasesor o metodólogo no consume cupo', async () => {
      await createThesis('diego', [{ tutor: 'carla', role: 'asesor' }]).expect(201);
      await createThesis('mariana', [{ tutor: 'carla', role: 'asesor' }]).expect(201);
      await createThesis('jorge', [{ tutor: 'carla', role: 'coasesor' }]).expect(201);
    });

    it('reasignar el mismo asesor a la misma tesis no cuenta doble', async () => {
      const diego = (await createThesis('diego', [{ tutor: 'carla', role: 'asesor' }]).expect(201)).body.id;
      await createThesis('mariana', [{ tutor: 'carla', role: 'asesor' }]).expect(201);
      await http().put(`/api/theses/${diego}/tutors/${ids.carla}`).set(admin()).send({ role: 'asesor' }).expect(200);
    });

    it('dos asignaciones simultáneas no superan el cupo', async () => {
      await createThesis('diego', [{ tutor: 'carla', role: 'asesor' }]).expect(201);
      const [a, b] = await Promise.all([
        createThesis('mariana', [{ tutor: 'carla', role: 'asesor' }]),
        createThesis('jorge', [{ tutor: 'carla', role: 'asesor' }]),
      ]);
      expect([a.status, b.status].sort((x, y) => x - y)).toEqual([201, 409]);
    });

    it('GET /api/advisors/load muestra la carga de cada docente', async () => {
      await createThesis('diego', [{ tutor: 'carla', role: 'asesor' }]).expect(201);
      await createThesis('mariana', [{ tutor: 'carla', role: 'asesor' }]).expect(201);
      await createThesis('jorge', [{ tutor: 'hernan', role: 'asesor' }]).expect(201);
      await http().patch(`/api/users/${ids.edwin}`).set(admin()).send({ active: false }).expect(200);

      const res = await http().get('/api/advisors/load').set(admin()).expect(200);
      expect(res.body.capacity).toBe(2);
      expect(res.body.data.map((a: { name: string; load: number; full: boolean }) => [a.name, a.load, a.full])).toEqual([
        ['Carla Meneses', 2, true],
        ['Hernán Cáceres', 1, false],
        ['Lucía Paredes', 0, false],
      ]); // Edwin está inactivo; los jurados y estudiantes no son asesores

      await http().get('/api/advisors/load').set(bearer(T.carla)).expect(403);
    });
  });

  describe('bandejas de coordinación', () => {
    it('filtra tesis sin asesor y sin jurado', async () => {
      const sinAsesor = (await createThesis('mariana').expect(201)).body.id;
      const conAsesor = await readyThesis();
      const list = async (qs: string) =>
        (await http().get(`/api/theses?${qs}`).set(admin()).expect(200)).body.data.map((t: { id: string }) => t.id);

      expect(await list('withoutAdvisor=true')).toEqual([sinAsesor]);
      expect(await list('withoutAdvisor=false')).toEqual([conAsesor]);
      expect(await list('status=en_revision&withoutJury=true')).toEqual([conAsesor]);

      await designate(conAsesor, jury('raul', 'sofia', 'hernan')).expect(200);
      expect(await list('status=en_revision&withoutJury=true')).toEqual([]);
      expect(await list('withoutJury=false')).toEqual([conAsesor]);
      await http().get('/api/theses?withoutJury=quizas').set(admin()).expect(400);
    });

    it('el filtro de usuarios acepta varios roles', async () => {
      const res = await http().get('/api/users?role=docente,jurado').set(admin()).expect(200);
      expect(res.body).toHaveLength(6);
      await http().get('/api/users?role=docente,rey').set(admin()).expect(400);
    });
  });

  describe('designar jurado', () => {
    it('designa presidente, secretario y vocal, y la tesis pasa a jurado', async () => {
      const id = await readyThesis();
      const res = await designate(id, jury('raul', 'hernan', 'lucia')).expect(200);

      expect(res.body.status).toBe('jurado');
      expect(res.body.jury.map((j: { name: string; role: string }) => [j.role, j.name])).toEqual([
        ['presidente', 'Raúl Ticona'],
        ['secretario', 'Hernán Cáceres'],
        ['vocal', 'Lucía Paredes'],
      ]);
    });

    it('solo el administrador designa', async () => {
      const id = await readyThesis();
      await designate(id, jury('raul', 'hernan', 'lucia'), T.carla).expect(403);
      await designate(id, jury('raul', 'hernan', 'lucia'), T.raul).expect(403);
      await designate(id, jury('raul', 'hernan', 'lucia'), T.diego).expect(403);
    });

    it('exige que el informe esté en revisión', async () => {
      const id = (await createThesis('diego', [{ tutor: 'carla', role: 'asesor' }]).expect(201)).body.id;
      await designate(id, jury('raul', 'hernan', 'lucia')).expect(409); // aún «propuesta»
      await setStatus(id, 'sustentacion');
      await designate(id, jury('raul', 'hernan', 'lucia')).expect(409);
    });

    it('rechaza jurados repetidos, tutores de la tesis y usuarios no habilitados', async () => {
      const id = await readyThesis();
      await designate(id, jury('raul', 'raul', 'lucia')).expect(400);
      await designate(id, jury('carla', 'raul', 'lucia')).expect(400); // Carla es la asesora
      await designate(id, { ...jury('raul', 'sofia', 'lucia'), vocalId: ids.diego }).expect(400); // estudiante
      await designate(id, { ...jury('raul', 'sofia', 'lucia'), vocalId: ids.admin }).expect(400); // administrador
      await designate(id, { ...jury('raul', 'sofia', 'lucia'), vocalId: '0190a1b2-0000-7000-8000-000000000000' }).expect(400);

      await http().patch(`/api/users/${ids.lucia}`).set(admin()).send({ active: false }).expect(200);
      await designate(id, jury('raul', 'sofia', 'lucia')).expect(400); // inactiva

      // Ninguno de los intentos cambió la tesis.
      const t = await http().get(`/api/theses/${id}`).set(admin());
      expect(t.body).toMatchObject({ status: 'en_revision', jury: [] });
    });

    it('un coasesor tampoco puede ser jurado', async () => {
      const id = await readyThesis();
      await http().put(`/api/theses/${id}/tutors/${ids.hernan}`).set(admin()).send({ role: 'coasesor' }).expect(200);
      await designate(id, jury('raul', 'hernan', 'lucia')).expect(400);
    });

    it('valida el cuerpo', async () => {
      const id = await readyThesis();
      await designate(id, { presidentId: ids.raul }).expect(400);
      await designate(id, { ...jury('raul', 'sofia', 'lucia'), extra: 'x' }).expect(400);
      await designate(id, { ...jury('raul', 'sofia', 'lucia'), vocalId: 'no-uuid' }).expect(400);
      await designate('0190a1b2-0000-7000-8000-000000000000', jury('raul', 'sofia', 'lucia')).expect(404);
    });

    it('rehacer el jurado reemplaza al anterior', async () => {
      const id = await readyThesis();
      await designate(id, jury('raul', 'hernan', 'lucia')).expect(200);
      const res = await designate(id, jury('sofia', 'edwin', 'raul')).expect(200);
      expect(res.body.jury.map((j: { name: string }) => j.name)).toEqual(['Sofía Ninaja', 'Edwin Quispe', 'Raúl Ticona']);
      expect(await db.query('SELECT count(*)::int AS n FROM "jury_members"')).toEqual([{ n: 3 }]);
    });

    it('dos designaciones simultáneas dejan un jurado completo y coherente', async () => {
      const id = await readyThesis();
      const [a, b] = await Promise.all([
        designate(id, jury('raul', 'hernan', 'lucia')),
        designate(id, jury('sofia', 'edwin', 'raul')),
      ]);
      expect([a.status, b.status]).toEqual([200, 200]);
      const t = await http().get(`/api/theses/${id}`).set(admin());
      expect(t.body.jury).toHaveLength(3);
      expect(new Set(t.body.jury.map((j: { id: string }) => j.id)).size).toBe(3);
    });

    it('quitar el jurado devuelve la tesis a revisión, solo antes de la sustentación', async () => {
      const id = await readyThesis();
      await http().delete(`/api/theses/${id}/jury`).set(admin()).expect(404); // aún no tiene jurado

      await designate(id, jury('raul', 'hernan', 'lucia')).expect(200);
      await http().delete(`/api/theses/${id}/jury`).set(bearer(T.carla)).expect(403);
      await http().delete(`/api/theses/${id}/jury`).set(admin()).expect(204);

      const t = await http().get(`/api/theses/${id}`).set(admin());
      expect(t.body).toMatchObject({ status: 'en_revision', jury: [] });

      await designate(id, jury('raul', 'hernan', 'lucia')).expect(200);
      await setStatus(id, 'sustentacion');
      await http().delete(`/api/theses/${id}/jury`).set(admin()).expect(409);
    });
  });

  describe('visibilidad del jurado', () => {
    let id: string;

    beforeEach(async () => {
      id = await readyThesis();
      await designate(id, jury('raul', 'hernan', 'lucia')).expect(200);
    });

    it('un jurado designado ve la tesis, y quien no lo es, no', async () => {
      const mine = await http().get('/api/theses').set(bearer(T.raul)).expect(200);
      expect(mine.body.data.map((t: { id: string }) => t.id)).toEqual([id]);
      await http().get(`/api/theses/${id}`).set(bearer(T.raul)).expect(200);

      expect((await http().get('/api/theses').set(bearer(T.sofia)).expect(200)).body.total).toBe(0);
      await http().get(`/api/theses/${id}`).set(bearer(T.sofia)).expect(403);
    });

    it('un docente designado jurado también ve la tesis de otro asesor', async () => {
      await http().get(`/api/theses/${id}`).set(bearer(T.hernan)).expect(200);
      expect((await http().get('/api/theses').set(bearer(T.hernan))).body.total).toBe(1);
      await http().get(`/api/theses/${id}`).set(bearer(T.edwin)).expect(403);
    });

    it('el jurado ve la tesis pero no sus tareas ni puede cambiarla', async () => {
      expect((await http().get('/api/tasks').set(bearer(T.raul)).expect(200)).body.total).toBe(0);
      await http().patch(`/api/theses/${id}`).set(bearer(T.raul)).send({ status: 'aprobada' }).expect(403);
    });

    it('el estudiante y sus tutores ven quién es el jurado', async () => {
      for (const who of [T.diego, T.carla]) {
        const t = await http().get(`/api/theses/${id}`).set(bearer(who)).expect(200);
        expect(t.body.jury).toHaveLength(3);
      }
    });

    it('con la tesis en jurado, el asesor ya no puede cambiar su estado', async () => {
      await http().patch(`/api/theses/${id}`).set(bearer(T.carla)).send({ status: 'en_desarrollo' }).expect(403);
      await http().patch(`/api/theses/${id}`).set(admin()).send({ status: 'sustentacion' }).expect(200);
    });
  });
});
