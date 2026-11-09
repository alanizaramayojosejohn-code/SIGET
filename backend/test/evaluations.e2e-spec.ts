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
  lucia: token('d3', 'lucia@sistemas.edu.bo', true, 'Lucía Paredes'),
  raul: token('j1', 'raul@sistemas.edu.bo', true, 'Raúl Ticona'),
  sofia: token('j2', 'sofia@sistemas.edu.bo', true, 'Sofía Ninaja'),
};
/** Los tres miembros del jurado: dos con rol jurado y un docente. */
const JURORS = [T.raul, T.sofia, T.hernan];

const pdf = (extra = 'informe') => Buffer.from(`%PDF-1.4\n${extra}\n%%EOF`);
const GOOD = { c1: 16, c2: 15, c3: 16, c4: 15, c5: 14 }; // ponderado 15,4
const POOR = { c1: 8, c2: 9, c3: 10, c4: 9, c5: 10 }; // ponderado 9,2

describe('Evaluación del jurado (e2e)', () => {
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
    for (const d of ['carla', 'hernan', 'lucia']) await role(d, 'docente');
    for (const j of ['raul', 'sofia']) await role(j, 'jurado');

    const mk = async (student: string) =>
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
            tutors: [{ tutorId: ids.carla, role: 'asesor' }],
          })
          .expect(201)
      ).body.id as string;
    thesis.diego = await mk('diego');
    thesis.mariana = await mk('mariana');
  });

  afterAll(async () => {
    await resetDatabase(db);
    await app.close();
  });

  const admin = () => bearer(T.admin);
  const setStatus = (id: string, status: string) =>
    http().patch(`/api/theses/${id}`).set(admin()).send({ status }).expect(200);

  const uploadReport = (id: string, who = T.diego, content = 'informe') =>
    http().post(`/api/theses/${id}/report`).set(bearer(who)).attach('file', pdf(content), 'informe.pdf');

  const designate = (id: string) =>
    http()
      .put(`/api/theses/${id}/jury`)
      .set(admin())
      .send({ presidentId: ids.raul, secretaryId: ids.sofia, vocalId: ids.hernan });

  /** Tesis de Diego con informe v1 y jurado designado: lista para evaluar. */
  async function evaluable() {
    await setStatus(thesis.diego, 'en_desarrollo');
    await uploadReport(thesis.diego).expect(201);
    await setStatus(thesis.diego, 'en_revision');
    await designate(thesis.diego).expect(200);
  }

  const mine = (who: string, id = thesis.diego) => http().get(`/api/theses/${id}/evaluation`).set(bearer(who));
  const scores = (who: string, body: Record<string, unknown>, id = thesis.diego) =>
    http().put(`/api/theses/${id}/evaluation/scores`).set(bearer(who)).send({ scores: body });
  const observe = (who: string, detail: string, id = thesis.diego) =>
    http().post(`/api/theses/${id}/evaluation/observations`).set(bearer(who)).send({ detail });
  const verdict = (who: string, v: string, id = thesis.diego) =>
    http().post(`/api/theses/${id}/evaluation/verdict`).set(bearer(who)).send({ verdict: v });
  const status = async (id = thesis.diego) => (await http().get(`/api/theses/${id}`).set(admin())).body.status as string;

  /** Cada miembro califica por completo y dictamina. */
  async function everyoneVotes(votes: [string, string, string], marks: Record<string, number>[] = [GOOD, GOOD, GOOD]) {
    for (const [i, who] of JURORS.entries()) {
      await scores(who, marks[i]).expect(200);
      if (votes[i] === 'observado') await observe(who, 'Corrige el capítulo III').expect(201);
      await verdict(who, votes[i]).expect(200);
    }
  }

  it('publica la rúbrica', async () => {
    const res = await http().get('/api/rubric').set(bearer(T.diego)).expect(200);
    expect(res.body.criteria.map((c: { id: string; weight: number }) => [c.id, c.weight])).toEqual([
      ['c1', 20],
      ['c2', 20],
      ['c3', 25],
      ['c4', 25],
      ['c5', 10],
    ]);
    expect(res.body).toMatchObject({ maxScore: 20, passingScore: 11 });
  });

  describe('mi evaluación', () => {
    beforeEach(evaluable);

    it('empieza como borrador vacío sin guardar nada', async () => {
      const res = await mine(T.raul).expect(200);
      expect(res.body).toMatchObject({
        thesis: { id: thesis.diego, status: 'jurado' },
        report: { version: 1 },
        state: 'pendiente',
        editable: true,
        scores: {},
        partialScore: null,
        complete: false,
        verdict: null,
        observations: [],
      });
      expect(await db.query('SELECT count(*)::int AS n FROM "evaluations"')).toEqual([{ n: 0 }]);
    });

    it('califica por partes y calcula el promedio ponderado', async () => {
      const first = await scores(T.raul, { c1: 15, c2: 14 }).expect(200);
      expect(first.body).toMatchObject({ state: 'en_evaluacion', partialScore: 14.5, complete: false });

      const next = await scores(T.raul, { c2: 16, c3: 12.5 }).expect(200);
      expect(next.body.scores).toEqual({ c1: 15, c2: 16, c3: 12.5 });
      expect(next.body.partialScore).toBe(14.3); // (15·20 + 16·20 + 12,5·25) / 65 = 14,35

      const all = await scores(T.raul, GOOD).expect(200);
      expect(all.body).toMatchObject({ complete: true, partialScore: 15.4 });
    });

    it('valida las notas', async () => {
      await scores(T.raul, {}).expect(400);
      await scores(T.raul, { c9: 10 }).expect(400);
      await scores(T.raul, { c1: 21 }).expect(400);
      await scores(T.raul, { c1: -1 }).expect(400);
      await scores(T.raul, { c1: 7.3 }).expect(400);
      await scores(T.raul, { c1: '15' }).expect(400);
      await http().put(`/api/theses/${thesis.diego}/evaluation/scores`).set(bearer(T.raul)).send({}).expect(400);
      expect(await db.query('SELECT count(*)::int AS n FROM "evaluations"')).toEqual([{ n: 0 }]);
    });

    it('agrega y quita observaciones propias', async () => {
      const a = await observe(T.raul, 'El objetivo no se relaciona con la hipótesis').expect(201);
      await observe(T.raul, 'Falta el marco legal').expect(201);
      expect(a.body.observations).toHaveLength(1);

      const [first] = (await mine(T.raul)).body.observations;
      const removed = await http()
        .delete(`/api/theses/${thesis.diego}/evaluation/observations/${first.id}`)
        .set(bearer(T.raul))
        .expect(200);
      expect(removed.body.observations.map((o: { detail: string }) => o.detail)).toEqual(['Falta el marco legal']);

      // No se puede quitar la observación de otro miembro del jurado.
      await observe(T.sofia, 'Observación de Sofía').expect(201);
      const sofiaObs = (await mine(T.sofia)).body.observations[0].id;
      await http().delete(`/api/theses/${thesis.diego}/evaluation/observations/${sofiaObs}`).set(bearer(T.raul)).expect(404);
      await observe(T.raul, 'ab').expect(400);
    });

    it('cada miembro tiene su propia evaluación, independiente de las demás', async () => {
      await scores(T.raul, GOOD).expect(200);
      expect((await mine(T.sofia)).body).toMatchObject({ scores: {}, state: 'pendiente' });
    });

    it('solo los miembros del jurado evalúan', async () => {
      for (const who of [T.lucia, T.carla]) {
        await mine(who).expect(403);
        await scores(who, GOOD).expect(403);
        await verdict(who, 'aprobado').expect(403);
      }
      for (const who of [T.diego, T.admin]) {
        await mine(who).expect(403); // por rol
        await scores(who, GOOD).expect(403);
      }
    });

    it('requiere que la tesis esté con el jurado', async () => {
      await setStatus(thesis.diego, 'sustentacion');
      await scores(T.raul, GOOD).expect(409);
      const view = (await mine(T.raul)).body;
      expect(view.editable).toBe(false);
    });
  });

  it('sin informe final no se puede evaluar', async () => {
    await setStatus(thesis.mariana, 'en_revision');
    await http()
      .put(`/api/theses/${thesis.mariana}/jury`)
      .set(admin())
      .send({ presidentId: ids.raul, secretaryId: ids.sofia, vocalId: ids.hernan })
      .expect(200);

    const view = await mine(T.raul, thesis.mariana).expect(200);
    expect(view.body).toMatchObject({ report: null, state: 'sin_informe', editable: false });
    await scores(T.raul, GOOD, thesis.mariana).expect(409);
  });

  describe('dictamen', () => {
    beforeEach(evaluable);

    it('exige los cinco criterios', async () => {
      await scores(T.raul, { c1: 15 }).expect(200);
      await verdict(T.raul, 'aprobado').expect(400);
      await verdict(T.sofia, 'aprobado').expect(400); // ni siquiera empezó
    });

    it('no se aprueba con nota menor a 11 y observar exige un punto', async () => {
      await scores(T.raul, POOR).expect(200);
      await verdict(T.raul, 'aprobado').expect(400);
      await verdict(T.raul, 'observado').expect(400);
      await observe(T.raul, 'Reforzar los resultados').expect(201);
      const ok = await verdict(T.raul, 'observado').expect(200);
      expect(ok.body).toMatchObject({ verdict: 'observado', finalScore: 9.2, state: 'dictaminada' });
      await verdict(T.sofia, 'rey').expect(400);
    });

    it('queda definitivo: nada se modifica después', async () => {
      await scores(T.raul, GOOD).expect(200);
      const res = await verdict(T.raul, 'aprobado').expect(200);
      expect(res.body).toMatchObject({ verdict: 'aprobado', finalScore: 15.4, editable: false });
      expect(res.body.submittedAt).toBeTruthy();

      await scores(T.raul, { c1: 10 }).expect(409);
      await observe(T.raul, 'Una más').expect(409);
      await verdict(T.raul, 'desaprobado').expect(409);
      expect((await mine(T.raul)).body.scores).toEqual(GOOD);
    });

    it('un dictamen sin nota final no existe en la base de datos', async () => {
      await scores(T.raul, GOOD).expect(200);
      await expect(db.query(`UPDATE evaluations SET verdict = 'aprobado'`)).rejects.toThrow();
    });
  });

  describe('resultado de la tesis', () => {
    beforeEach(evaluable);

    it('no cambia hasta que votan los tres', async () => {
      await scores(T.raul, GOOD).expect(200);
      await verdict(T.raul, 'aprobado').expect(200);
      await scores(T.sofia, GOOD).expect(200);
      await verdict(T.sofia, 'aprobado').expect(200);
      expect(await status()).toBe('jurado');
      await scores(T.hernan, GOOD).expect(200);
      await verdict(T.hernan, 'aprobado').expect(200);
      expect(await status()).toBe('sustentacion');
    });

    it('si alguno observa, la tesis queda observada', async () => {
      await everyoneVotes(['aprobado', 'observado', 'aprobado']);
      expect(await status()).toBe('observada');
    });

    it('un solo desaprobado no la desaprueba; con dos, sí', async () => {
      await everyoneVotes(['aprobado', 'desaprobado', 'aprobado'], [GOOD, POOR, GOOD]);
      expect(await status()).toBe('observada');
    });

    it('con dos desaprobados queda desaprobada', async () => {
      await everyoneVotes(['desaprobado', 'desaprobado', 'aprobado'], [POOR, POOR, GOOD]);
      expect(await status()).toBe('desaprobada');
    });

    it('tres dictámenes simultáneos no pierden la consolidación', async () => {
      for (const who of JURORS) await scores(who, GOOD).expect(200);
      const results = await Promise.all(JURORS.map((who) => verdict(who, 'aprobado')));
      expect(results.map((r) => r.status)).toEqual([200, 200, 200]);
      expect(await status()).toBe('sustentacion');
    });
  });

  describe('segunda ronda tras una observación', () => {
    it('el estudiante corrige, se vuelve a evaluar el nuevo informe y se conserva el historial', async () => {
      await evaluable();
      await everyoneVotes(['aprobado', 'observado', 'aprobado']);
      expect(await status()).toBe('observada');

      await uploadReport(thesis.diego, T.diego, 'corregido').expect(201); // v2, permitido en «observada»
      await http().patch(`/api/theses/${thesis.diego}`).set(bearer(T.carla)).send({ status: 'en_revision' }).expect(200);
      await designate(thesis.diego).expect(200);
      expect(await status()).toBe('jurado');

      // Cada miembro parte de cero sobre la versión 2.
      const fresh = (await mine(T.raul)).body;
      expect(fresh).toMatchObject({ report: { version: 2 }, state: 'pendiente', scores: {}, verdict: null, editable: true });

      await everyoneVotes(['aprobado', 'aprobado', 'aprobado']);
      expect(await status()).toBe('sustentacion');

      const all = await http().get(`/api/theses/${thesis.diego}/evaluations`).set(admin()).expect(200);
      expect(all.body.rounds.map((r: { reportVersion: number }) => r.reportVersion)).toEqual([2, 1]);
      expect(all.body.rounds[1].evaluations.map((e: { verdict: string }) => e.verdict).sort()).toEqual([
        'aprobado',
        'aprobado',
        'observado',
      ]);
    });
  });

  describe('consultar todas las evaluaciones', () => {
    beforeEach(async () => {
      await evaluable();
      await everyoneVotes(['aprobado', 'observado', 'aprobado']);
    });

    const all = (who: string, id = thesis.diego) => http().get(`/api/theses/${id}/evaluations`).set(bearer(who));

    it('el administrador y los tutores ven notas y observaciones de todos', async () => {
      for (const who of [T.admin, T.carla]) {
        const res = await all(who).expect(200);
        const evals = res.body.rounds[0].evaluations;
        expect(evals).toHaveLength(3);
        expect(evals[0]).toMatchObject({ scores: GOOD, finalScore: 15.4, state: 'dictaminada' });
        expect(evals.flatMap((e: { observations: unknown[] }) => e.observations)).toHaveLength(1);
      }
    });

    it('el estudiante ve dictámenes y observaciones, pero no las notas', async () => {
      const res = await all(T.diego).expect(200);
      const evals = res.body.rounds[0].evaluations;
      expect(evals).toHaveLength(3);
      for (const e of evals) {
        expect(e).not.toHaveProperty('scores');
        expect(e).not.toHaveProperty('finalScore');
        expect(e.verdict).toBeTruthy();
      }
      expect(JSON.stringify(res.body)).toContain('Corrige el capítulo III');
    });

    it('el estudiante no ve evaluaciones aún sin dictaminar', async () => {
      await db.query(`DELETE FROM evaluation_observations`);
      await db.query(`UPDATE evaluations SET verdict = NULL, final_score = NULL, submitted_at = NULL WHERE juror_id = $1`, [ids.sofia]);
      const evals = (await all(T.diego).expect(200)).body.rounds[0].evaluations;
      expect(evals).toHaveLength(2);
    });

    it('un jurado no ve las evaluaciones de sus colegas; tampoco quien no tiene acceso', async () => {
      await all(T.raul).expect(403);
      await all(T.lucia).expect(403);
      await all(T.mariana).expect(403);
    });
  });

  describe('mis tesis como jurado', () => {
    it('lista mis tesis con el estado de mi evaluación, lo pendiente primero', async () => {
      await evaluable();
      await setStatus(thesis.mariana, 'en_revision');
      await http()
        .put(`/api/theses/${thesis.mariana}/jury`)
        .set(admin())
        .send({ presidentId: ids.sofia, secretaryId: ids.raul, vocalId: ids.hernan })
        .expect(200);

      let list = (await http().get('/api/evaluations/mine').set(bearer(T.raul)).expect(200)).body;
      expect(list.map((i: { thesis: { code: string }; state: string; actionable: boolean }) => [i.state, i.actionable])).toEqual([
        ['pendiente', true],
        ['sin_informe', false],
      ]);
      expect(list[0]).toMatchObject({ juryRole: 'presidente', report: { version: 1 }, thesis: { student: { name: 'Diego Mamani Peralta' } } });

      await scores(T.raul, GOOD).expect(200);
      list = (await http().get('/api/evaluations/mine').set(bearer(T.raul))).body;
      expect(list[0]).toMatchObject({ state: 'en_evaluacion', actionable: true });

      await verdict(T.raul, 'aprobado').expect(200);
      list = (await http().get('/api/evaluations/mine').set(bearer(T.raul))).body;
      expect(list[0]).toMatchObject({ state: 'dictaminada', verdict: 'aprobado', finalScore: 15.4, actionable: false });
    });

    it('quien no es jurado de nada recibe una lista vacía; los estudiantes no acceden', async () => {
      expect((await http().get('/api/evaluations/mine').set(bearer(T.lucia)).expect(200)).body).toEqual([]);
      await http().get('/api/evaluations/mine').set(bearer(T.diego)).expect(403);
      await http().get('/api/evaluations/mine').set(bearer(T.admin)).expect(403);
    });
  });
});
