import { vi } from 'vitest';
import type { DataSource } from 'typeorm';
import { aprobarProyecto, bearer, createTestApp, resetDatabase, token } from './helpers.js';

vi.hoisted(() => {
  process.env.BOOTSTRAP_ADMIN_EMAIL = 'admin@sistemas.edu.bo';
});

const T = {
  admin: token('a1', 'admin@sistemas.edu.bo', true, 'Coordinación'),
  diego: token('s1', 'diego@sistemas.edu.bo', true, 'Diego Mamani Peralta'),
  mariana: token('s2', 'mariana@sistemas.edu.bo', true, 'Mariana Huanca'),
  carla: token('d1', 'carla@sistemas.edu.bo', true, 'Carla Meneses'),
  hernan: token('d2', 'hernan@sistemas.edu.bo', true, 'Hernán Cáceres'),
  lucia: token('d3', 'lucia@sistemas.edu.bo', true, 'Lucía Paredes'),
  raul: token('j1', 'raul@sistemas.edu.bo', true, 'Raúl Ticona'),
  sofia: token('j2', 'sofia@sistemas.edu.bo', true, 'Sofía Ninaja'),
};
/** Presidente, secretario y vocal de la tesis de Diego. */
const JURY = [T.raul, T.sofia, T.hernan];

const inHours = (h: number) => new Date(Date.now() + h * 3_600_000).toISOString();
const pdf = () => Buffer.from('%PDF-1.4\ninforme\n%%EOF');
const GOOD = { c1: 16, c2: 15, c3: 16, c4: 15, c5: 14 };

describe('Actas de defensa (e2e)', () => {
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
    const role = (who: string, r: string) =>
      http().patch(`/api/users/${ids[who]}`).set(bearer(T.admin)).send({ role: r }).expect(200);
    for (const d of ['carla', 'hernan', 'lucia']) await role(d, 'docente');
    for (const j of ['raul', 'sofia']) await role(j, 'jurado');

    thesisId = (
      await http()
        .post('/api/theses')
        .set(admin())
        .send({
          studentId: ids.diego,
          title: 'Modelo predictivo de deserción',
          line: 'Ciencia de datos',
          modality: 'tesis',
          period: '2026-II',
          tutors: [{ tutorId: ids.carla, role: 'asesor' }],
        })
        .expect(201)
    ).body.id;
  });

  afterAll(async () => {
    await resetDatabase(db);
    await app.close();
  });

  const admin = () => bearer(T.admin);
  const patchThesis = (status: string) =>
    http().patch(`/api/theses/${thesisId}`).set(admin()).send({ estado: status }).expect(200);

  /** Deja la tesis en `sustentacion` con jurado y una defensa programada. */
  async function scheduled() {
    await patchThesis('en_revision');
    await http()
      .put(`/api/theses/${thesisId}/jury`)
      .set(admin())
      .send({ presidentId: ids.raul, secretaryId: ids.sofia, vocalId: ids.hernan })
      .expect(200);
    await aprobarProyecto(db, thesisId);
    await patchThesis('sustentacion');
    return (
      await http()
        .post('/api/defenses')
        .set(admin())
        .send({ thesisId, startsAt: inHours(48), mode: 'presencial', place: 'Auditorio A' })
        .expect(201)
    ).body.id as string;
  }

  /** Igual, pero la defensa ya se realizó: el acta está abierta. */
  async function held() {
    const id = await scheduled();
    await db.query(`UPDATE defenses SET starts_at = now() - interval '1 hour' WHERE id = $1`, [id]);
    await http().post(`/api/defenses/${id}/hold`).set(admin()).expect(200);
    return id;
  }

  const score = (id: string, who: string, value: unknown, observations?: string) =>
    http()
      .put(`/api/defenses/${id}/score`)
      .set(bearer(who))
      .send(observations === undefined ? { score: value } : { score: value, observations });
  const close = (id: string, who = T.raul) => http().post(`/api/defenses/${id}/close`).set(bearer(who));
  const view = async (id: string, who: string) => (await http().get(`/api/defenses/${id}`).set(bearer(who)).expect(200)).body;
  const thesisStatus = async () => (await http().get(`/api/theses/${thesisId}`).set(admin())).body.estado as string;
  const everyoneScores = async (id: string, values: [number, number, number]) => {
    for (const [i, who] of JURY.entries()) await score(id, who, values[i]).expect(200);
  };

  describe('registrar notas', () => {
    it('solo con la defensa ya realizada', async () => {
      const id = await scheduled();
      await score(id, T.raul, 16).expect(409);
      await close(id).expect(409);
    });

    it('cada miembro registra y corrige su nota; el acta lo refleja', async () => {
      const id = await held();
      const first = await score(id, T.raul, 16).expect(200);
      expect(first.body.acta.myScore).toBe(16);
      expect(first.body.acta.complete).toBe(false);

      await score(id, T.raul, 17.5).expect(200); // corrige
      await score(id, T.sofia, 15).expect(200);
      const done = await score(id, T.hernan, 16).expect(200);
      expect(done.body.acta.complete).toBe(true);
      expect(done.body.acta.scores.map((s: { role: string; score: number }) => [s.role, s.score])).toEqual([
        ['presidente', 17.5],
        ['secretario', 15],
        ['vocal', 16],
      ]);
      expect(await db.query('SELECT count(*)::int AS n FROM "defense_scores"')).toEqual([{ n: 3 }]);
    });

    it('guarda, corrige y conserva las observaciones de cada miembro', async () => {
      const id = await held();
      const first = await score(id, T.raul, 16, '  Buena exposición  ').expect(200);
      expect(first.body.acta.myObservations).toBe('Buena exposición');

      const comoAdmin = await view(id, T.admin);
      const notaRaul = comoAdmin.acta.scores.find((s: { jurorId: string }) => s.jurorId === ids.raul);
      expect(notaRaul).toMatchObject({ score: 16, observations: 'Buena exposición' });

      await score(id, T.raul, 17, 'Con corrección').expect(200);
      expect((await view(id, T.raul)).acta.myObservations).toBe('Con corrección');

      // Corregir solo la nota no borra la observación ya guardada.
      await score(id, T.raul, 18).expect(200);
      expect((await view(id, T.raul)).acta.myObservations).toBe('Con corrección');

      await score(id, T.raul, 15, 'x'.repeat(501)).expect(400);
    });

    it('valida la nota', async () => {
      const id = await held();
      for (const bad of [21, -1, 7.3, '15', null, undefined]) await score(id, T.raul, bad).expect(400);
      await http().put(`/api/defenses/${id}/score`).set(bearer(T.raul)).send({}).expect(400);
      await http().put(`/api/defenses/${id}/score`).set(bearer(T.raul)).send({ score: 10, extra: 1 }).expect(400);
      expect(await db.query('SELECT count(*)::int AS n FROM "defense_scores"')).toEqual([{ n: 0 }]);
    });

    it('solo los miembros del jurado de esa tesis', async () => {
      const id = await held();
      for (const who of [T.carla, T.lucia, T.diego, T.admin]) await score(id, who, 15).expect(403);
      await score('0190a1b2-0000-7000-8000-000000000000', T.raul, 15).expect(404);
    });
  });

  describe('visibilidad del acta', () => {
    it('el jurado y el administrador ven todas las notas; el estudiante y el tutor no, mientras esté abierta', async () => {
      const id = await held();
      await everyoneScores(id, [16, 15, 17]);

      for (const who of [T.raul, T.sofia, T.hernan, T.admin]) {
        expect((await view(id, who)).acta.scores).toHaveLength(3);
      }
      for (const who of [T.diego, T.carla]) {
        const acta = (await view(id, who)).acta;
        expect(acta).not.toHaveProperty('scores');
        expect(acta).not.toHaveProperty('complete');
        expect(acta).toMatchObject({ closed: false, finalScore: null, result: null });
      }
      expect(await view(id, T.raul)).toMatchObject({ acta: { myScore: 16 } });
      expect((await view(id, T.admin)).acta).not.toHaveProperty('myScore');
    });

    it('la lista filtra las actas abiertas y cerradas', async () => {
      const id = await held();
      const open = await http().get('/api/defenses?estado=realizada&cerrada=false').set(bearer(T.raul)).expect(200);
      expect(open.body.data.map((d: { id: string }) => d.id)).toEqual([id]);
      expect((await http().get('/api/defenses?cerrada=true').set(admin()).expect(200)).body.total).toBe(0);

      await everyoneScores(id, [16, 15, 17]);
      await close(id).expect(200);
      expect((await http().get('/api/defenses?cerrada=true').set(admin())).body.total).toBe(1);
      expect((await http().get('/api/defenses?cerrada=false').set(admin())).body.total).toBe(0);
      await http().get('/api/defenses?cerrada=quizas').set(admin()).expect(400);
    });
  });

  describe('cerrar el acta', () => {
    it('exige las tres notas', async () => {
      const id = await held();
      await close(id).expect(409);
      await score(id, T.raul, 16).expect(200);
      await score(id, T.sofia, 15).expect(200);
      const res = await close(id).expect(409);
      expect(res.body.message).toContain('Faltan las notas de 1');
      expect(await thesisStatus()).toBe('sustentacion');
    });

    it('con promedio de 11 o más la tesis queda aprobada', async () => {
      const id = await held();
      await everyoneScores(id, [16, 15, 17]);
      const res = await close(id, T.sofia).expect(200);
      expect(res.body.acta).toMatchObject({ closed: true, finalScore: 16, result: 'aprobado' });
      expect(await thesisStatus()).toBe('aprobada');
    });

    it('con promedio menor a 11 la tesis queda desaprobada', async () => {
      const id = await held();
      await everyoneScores(id, [8, 9, 10]);
      const res = await close(id).expect(200);
      expect(res.body.acta).toMatchObject({ finalScore: 9, result: 'desaprobado' });
      expect(await thesisStatus()).toBe('desaprobada');
    });

    it('el promedio se redondea a un decimal y 11 justo aprueba', async () => {
      const id = await held();
      await everyoneScores(id, [14, 15, 15]); // 14,666… → 14,7
      expect((await close(id).expect(200)).body.acta.finalScore).toBe(14.7);
    });

    it('el límite exacto de 11 aprueba', async () => {
      const id = await held();
      await everyoneScores(id, [11, 11, 11]);
      expect((await close(id).expect(200)).body.acta).toMatchObject({ finalScore: 11, result: 'aprobado' });
    });

    it('lo cierra un miembro del jurado o el administrador; nadie más', async () => {
      const id = await held();
      await everyoneScores(id, [16, 15, 17]);
      for (const who of [T.carla, T.lucia, T.diego]) await close(id, who).expect(403);
      await close(id, T.admin).expect(200);
    });

    it('queda definitivo: ni notas ni un segundo cierre', async () => {
      const id = await held();
      await everyoneScores(id, [16, 15, 17]);
      await close(id).expect(200);

      await score(id, T.raul, 5).expect(409);
      await close(id).expect(409);
      await close(id, T.admin).expect(409);
      expect((await view(id, T.raul)).acta.finalScore).toBe(16);
    });

    it('la nota final y el resultado los ven todos con acceso; el tutor ve además las notas', async () => {
      const id = await held();
      await everyoneScores(id, [16, 15, 17]);
      await close(id).expect(200);

      const student = (await view(id, T.diego)).acta;
      expect(student).toMatchObject({ closed: true, finalScore: 16, result: 'aprobado' });
      expect(student).not.toHaveProperty('scores');
      expect((await view(id, T.carla)).acta.scores).toHaveLength(3);
    });

    it('no cierra si la tesis ya salió de «sustentacion»', async () => {
      const id = await held();
      await everyoneScores(id, [16, 15, 17]);
      await patchThesis('archivada');
      await close(id).expect(409);
    });

    it('dos cierres simultáneos: uno entra y el otro recibe 409', async () => {
      const id = await held();
      await everyoneScores(id, [16, 15, 17]);
      const [a, b] = await Promise.all([close(id, T.raul), close(id, T.sofia)]);
      expect([a.status, b.status].sort((x, y) => x - y)).toEqual([200, 409]);
      expect(await thesisStatus()).toBe('aprobada');
    });

    it('la base de datos impide un acta cerrada sin resultado', async () => {
      const id = await held();
      await expect(db.query(`UPDATE defenses SET closed_at = now() WHERE id = $1`, [id])).rejects.toThrow();
      await expect(db.query(`UPDATE defense_scores SET score = 25`)).resolves.toBeDefined(); // sin filas aún
      await score(id, T.raul, 10).expect(200);
      await expect(db.query(`UPDATE defense_scores SET score = 25`)).rejects.toThrow();
    });
  });

  describe('recorrido completo de una tesis', () => {
    it('del informe final al acta: propuesta → … → aprobada', async () => {
      // Desarrollo y entrega del informe final
      await patchThesis('en_desarrollo');
      await http().post(`/api/theses/${thesisId}/report`).set(bearer(T.diego)).attach('file', pdf(), 'informe.pdf').expect(201);
      await http().patch(`/api/theses/${thesisId}`).set(bearer(T.carla)).send({ estado: 'en_revision' }).expect(200);

      // Coordinación designa el jurado y cada miembro evalúa
      await http()
        .put(`/api/theses/${thesisId}/jury`)
        .set(admin())
        .send({ presidentId: ids.raul, secretaryId: ids.sofia, vocalId: ids.hernan })
        .expect(200);
      for (const who of JURY) {
        await http().put(`/api/theses/${thesisId}/evaluation/scores`).set(bearer(who)).send({ scores: GOOD }).expect(200);
        await http().post(`/api/theses/${thesisId}/evaluation/verdict`).set(bearer(who)).send({ verdict: 'aprobado' }).expect(200);
      }
      expect(await thesisStatus()).toBe('sustentacion');

      // El proyecto quedó aprobado por el jurado antes de programar.
      await aprobarProyecto(db, thesisId);

      // Programar, realizar, calificar y cerrar el acta
      const defenseId = (
        await http()
          .post('/api/defenses')
          .set(admin())
          .send({ thesisId, startsAt: inHours(72), mode: 'virtual', place: 'Zoom institucional' })
          .expect(201)
      ).body.id as string;
      const agenda = await http().get('/api/schedule').set(bearer(T.diego)).expect(200);
      expect(agenda.body.data.map((i: { kind: string }) => i.kind)).toContain('sustentacion');

      await db.query(`UPDATE defenses SET starts_at = now() - interval '1 hour' WHERE id = $1`, [defenseId]);
      await http().post(`/api/defenses/${defenseId}/hold`).set(bearer(T.raul)).expect(200); // el presidente
      await everyoneScores(defenseId, [16, 17, 15]);
      await close(defenseId, T.hernan).expect(200);

      expect(await thesisStatus()).toBe('aprobada');
      const final = await view(defenseId, T.diego);
      expect(final.acta).toMatchObject({ closed: true, finalScore: 16, result: 'aprobado' });
    });
  });
});
