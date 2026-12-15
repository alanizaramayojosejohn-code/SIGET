import { vi } from 'vitest';
import type { DataSource } from 'typeorm';
import { aprobarProyecto, bearer, checklistPerfil, createTestApp, resetDatabase, token } from './helpers.js';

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
/** Los tres tribunales de la tesis de Diego (sin cargos). */
const JURY = [T.raul, T.sofia, T.hernan];

const inHours = (h: number) => new Date(Date.now() + h * 3_600_000).toISOString();
const pdf = () => Buffer.from('%PDF-1.4\ninforme\n%%EOF');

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
      .send({ memberIds: [ids.raul, ids.sofia, ids.hernan] })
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

  /** Registra la calificación final (0–100); al registrarla el acta queda cerrada. */
  const grade = (id: string, who: string, value: unknown, observations?: string) =>
    http()
      .put(`/api/defenses/${id}/score`)
      .set(bearer(who))
      .send(observations === undefined ? { score: value } : { score: value, observations });
  const view = async (id: string, who: string) => (await http().get(`/api/defenses/${id}`).set(bearer(who)).expect(200)).body;
  const thesisStatus = async () => (await http().get(`/api/theses/${thesisId}`).set(admin())).body.estado as string;

  describe('calificación final', () => {
    it('solo con la defensa ya realizada', async () => {
      const id = await scheduled();
      await grade(id, T.raul, 80).expect(409);
    });

    it('un solo registro califica y cierra el acta', async () => {
      const id = await held();
      const res = await grade(id, T.raul, 80).expect(200);
      expect(res.body.acta).toMatchObject({
        closed: true,
        finalScore: 80,
        result: 'aprobado',
        gradedBy: { id: ids.raul, name: 'Raúl Ticona' },
      });
      expect(res.body.jury.every((j: object) => !('role' in j))).toBe(true);
      expect(await thesisStatus()).toBe('aprobada');
    });

    it('con 51 o más la tesis queda aprobada', async () => {
      const id = await held();
      expect((await grade(id, T.sofia, 51).expect(200)).body.acta).toMatchObject({ finalScore: 51, result: 'aprobado' });
      expect(await thesisStatus()).toBe('aprobada');
    });

    it('con menos de 51 la tesis queda desaprobada', async () => {
      const id = await held();
      const res = await grade(id, T.hernan, 50.5).expect(200);
      expect(res.body.acta).toMatchObject({ finalScore: 50.5, result: 'desaprobado' });
      expect(await thesisStatus()).toBe('desaprobada');
    });

    it('guarda las observaciones recortadas', async () => {
      const id = await held();
      const res = await grade(id, T.raul, 70, '  Buena exposición  ').expect(200);
      expect(res.body.acta.observations).toBe('Buena exposición');
    });

    it('valida la nota: de 0 a 100 con un decimal', async () => {
      const id = await held();
      for (const bad of [101, -1, 70.55, '70', null, undefined]) await grade(id, T.raul, bad).expect(400);
      await grade(id, T.raul, 70, 'x'.repeat(501)).expect(400);
      await http().put(`/api/defenses/${id}/score`).set(bearer(T.raul)).send({}).expect(400);
      await http().put(`/api/defenses/${id}/score`).set(bearer(T.raul)).send({ score: 70, extra: 1 }).expect(400);
      expect((await view(id, T.admin)).acta.closed).toBe(false);
    });

    it('los extremos 0 y 100 son válidos', async () => {
      const id = await held();
      expect((await grade(id, T.raul, 100).expect(200)).body.acta.finalScore).toBe(100);
    });

    it('lo registra un miembro del tribunal o el administrador; nadie más', async () => {
      const id = await held();
      for (const who of [T.carla, T.lucia, T.diego]) await grade(id, who, 70).expect(403);
      await grade('0190a1b2-0000-7000-8000-000000000000', T.raul, 70).expect(404);
      expect((await grade(id, T.admin, 70).expect(200)).body.acta.gradedBy).toMatchObject({ name: 'Coordinación' });
    });

    it('queda definitivo: no se puede calificar dos veces', async () => {
      const id = await held();
      await grade(id, T.raul, 80).expect(200);
      await grade(id, T.sofia, 20).expect(409);
      await grade(id, T.admin, 20).expect(409);
      expect((await view(id, T.raul)).acta.finalScore).toBe(80);
    });

    it('dos calificaciones simultáneas: una entra y la otra recibe 409', async () => {
      const id = await held();
      const [a, b] = await Promise.all([grade(id, T.raul, 80), grade(id, T.sofia, 90)]);
      expect([a.status, b.status].sort((x, y) => x - y)).toEqual([200, 409]);
      expect(await thesisStatus()).toBe('aprobada');
    });

    it('no califica si la tesis ya salió de «sustentacion»', async () => {
      const id = await held();
      await patchThesis('archivada');
      await grade(id, T.raul, 80).expect(409);
    });

    it('la base de datos impide un acta cerrada sin resultado o una nota fuera de rango', async () => {
      const id = await held();
      await expect(db.query(`UPDATE defenses SET closed_at = now() WHERE id = $1`, [id])).rejects.toThrow();
      await expect(
        db.query(
          `UPDATE defenses SET closed_at = now(), final_score = 101, result = 'aprobado' WHERE id = $1`,
          [id],
        ),
      ).rejects.toThrow();
    });
  });

  describe('visibilidad del acta', () => {
    it('abierta: nadie ve nota; cerrada: nota y resultado los ve cualquiera con acceso', async () => {
      const id = await held();
      for (const who of [T.raul, T.admin, T.carla, T.diego]) {
        expect((await view(id, who)).acta).toMatchObject({ closed: false, finalScore: null, result: null });
      }
      await grade(id, T.raul, 80, 'Sólida').expect(200);

      for (const who of [T.diego, T.carla, T.sofia, T.admin]) {
        expect((await view(id, who)).acta).toMatchObject({ closed: true, finalScore: 80, result: 'aprobado' });
      }
    });

    it('las observaciones las ven coordinación, tribunal y tutores; el estudiante no', async () => {
      const id = await held();
      await grade(id, T.raul, 80, 'Sólida').expect(200);
      for (const who of [T.admin, T.raul, T.sofia, T.carla]) {
        expect((await view(id, who)).acta.observations).toBe('Sólida');
      }
      expect((await view(id, T.diego)).acta).not.toHaveProperty('observations');
    });

    it('la lista filtra las actas abiertas y cerradas', async () => {
      const id = await held();
      const open = await http().get('/api/defenses?estado=realizada&cerrada=false').set(bearer(T.raul)).expect(200);
      expect(open.body.data.map((d: { id: string }) => d.id)).toEqual([id]);
      expect((await http().get('/api/defenses?cerrada=true').set(admin()).expect(200)).body.total).toBe(0);

      await grade(id, T.raul, 80).expect(200);
      expect((await http().get('/api/defenses?cerrada=true').set(admin())).body.total).toBe(1);
      expect((await http().get('/api/defenses?cerrada=false').set(admin())).body.total).toBe(0);
      await http().get('/api/defenses?cerrada=quizas').set(admin()).expect(400);
    });
  });

  describe('recorrido completo de una tesis', () => {
    it('del tema al acta: tema → perfil → proyecto → defensa → aprobada', async () => {
      const doc = (tipo: string, accion: string) => `/api/theses/${thesisId}/documents/${tipo}/${accion}`;

      // Tema: lo registra el estudiante y lo aprueba el asesor.
      await http()
        .post(`/api/theses/${thesisId}/topic-decision`)
        .set(bearer(T.carla))
        .send({ decision: 'aprobado' })
        .expect(200);
      expect(await thesisStatus()).toBe('tema_aprobado');

      // Perfil: el tutor aprueba el avance, el estudiante lo envía y coordinación designa y envía al tribunal.
      const enviarEtapa = async (tipo: string, archivo: string) => {
        const avance = (
          await http().post(doc(tipo, 'advances')).set(bearer(T.diego)).attach('file', pdf(), archivo).expect(201)
        ).body.id as string;
        await http().post(`/api/theses/advances/${avance}/review`).set(bearer(T.carla)).send({ decision: 'revisado' }).expect(200);
        await http().post(doc(tipo, 'submissions')).set(bearer(T.diego)).send({ advanceId: avance }).expect(201);
      };
      await enviarEtapa('perfil', 'perfil.pdf');
      await http()
        .put(`/api/theses/${thesisId}/jury`)
        .set(admin())
        .send({ memberIds: [ids.raul, ids.sofia, ids.hernan] })
        .expect(200);
      await http().post(doc('perfil', 'send-to-jury')).set(admin()).expect(200);
      for (const who of JURY) {
        await http()
          .post(doc('perfil', 'jury-decision'))
          .set(bearer(who))
          .send({ decision: 'aprobado', checklist: checklistPerfil() })
          .expect(200);
      }
      expect(await thesisStatus()).toBe('en_desarrollo');

      // Proyecto: con el tribunal ya designado, el envío va directo a los tribunales.
      await enviarEtapa('proyecto', 'proyecto.pdf');
      for (const who of JURY) {
        await http().post(doc('proyecto', 'jury-decision')).set(bearer(who)).send({ decision: 'aprobado' }).expect(200);
      }
      expect(await thesisStatus()).toBe('sustentacion');


      // Programar, realizar y calificar: la nota final cierra el acta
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
      await http().post(`/api/defenses/${defenseId}/hold`).set(bearer(T.raul)).expect(200); // cualquier tribunal
      await grade(defenseId, T.hernan, 85).expect(200);

      expect(await thesisStatus()).toBe('aprobada');
      const final = await view(defenseId, T.diego);
      expect(final.acta).toMatchObject({ closed: true, finalScore: 85, result: 'aprobado' });
    }, 30_000);
  });
});
