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
  jorge: token('s3', 'jorge@sistemas.edu.bo', true, 'Jorge Luna'),
  carla: token('d1', 'carla@sistemas.edu.bo', true, 'Carla Meneses'),
  hernan: token('d2', 'hernan@sistemas.edu.bo', true, 'Hernán Cáceres'),
  lucia: token('d3', 'lucia@sistemas.edu.bo', true, 'Lucía Paredes'),
  edwin: token('d4', 'edwin@sistemas.edu.bo', true, 'Edwin Quispe'),
  ana: token('d5', 'ana@sistemas.edu.bo', true, 'Ana Flores'),
  beto: token('d6', 'beto@sistemas.edu.bo', true, 'Beto Ramos'),
  raul: token('j1', 'raul@sistemas.edu.bo', true, 'Raúl Ticona'),
  sofia: token('j2', 'sofia@sistemas.edu.bo', true, 'Sofía Ninaja'),
  cesar: token('j3', 'cesar@sistemas.edu.bo', true, 'César Vilca'),
};

const inHours = (h: number) => new Date(Date.now() + h * 3_600_000).toISOString();

describe('Defensas (e2e)', () => {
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
    for (const d of ['carla', 'hernan', 'lucia', 'edwin', 'ana', 'beto']) await role(d, 'docente');
    for (const j of ['raul', 'sofia', 'cesar']) await role(j, 'jurado');

    /** Tesis lista para sustentar: con jurado completo y en estado «sustentacion». */
    const ready = async (student: string, tutor: string, jury: [string, string, string]) => {
      const id = (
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
      await http().patch(`/api/theses/${id}`).set(bearer(T.admin)).send({ estado: 'en_revision' }).expect(200);
      await http()
        .put(`/api/theses/${id}/jury`)
        .set(bearer(T.admin))
        .send({ presidentId: ids[jury[0]], secretaryId: ids[jury[1]], vocalId: ids[jury[2]] })
        .expect(200);
      await aprobarProyecto(db, id);
      await http().patch(`/api/theses/${id}`).set(bearer(T.admin)).send({ estado: 'sustentacion' }).expect(200);
      return id;
    };
    thesis.diego = await ready('diego', 'carla', ['raul', 'sofia', 'hernan']);
    thesis.mariana = await ready('mariana', 'carla', ['raul', 'lucia', 'edwin']); // comparte a Raúl con Diego
    thesis.jorge = await ready('jorge', 'edwin', ['ana', 'beto', 'cesar']); // jurado distinto
  });

  afterAll(async () => {
    await resetDatabase(db);
    await app.close();
  });

  const admin = () => bearer(T.admin);

  const schedule = (id: string, over: Record<string, unknown> = {}, who = T.admin) =>
    http()
      .post('/api/defenses')
      .set(bearer(who))
      .send({ thesisId: id, startsAt: inHours(48), mode: 'presencial', place: 'Auditorio A', ...over });

  const pastDate = (defenseId: string) =>
    db.query(`UPDATE defenses SET starts_at = now() - interval '1 hour' WHERE id = $1`, [defenseId]);

  describe('programar', () => {
    it('programa la defensa y devuelve el jurado ordenado', async () => {
      const res = await schedule(thesis.diego, { note: 'Traer proyector' }).expect(201);
      expect(res.body).toMatchObject({
        status: 'programada',
        mode: 'presencial',
        place: 'Auditorio A',
        note: 'Traer proyector',
        heldAt: null,
        student: { name: 'Diego Mamani Peralta' },
        thesis: { id: thesis.diego, status: 'sustentacion' },
      });
      expect(res.body.jury.map((j: { role: string; name: string }) => [j.role, j.name])).toEqual([
        ['presidente', 'Raúl Ticona'],
        ['secretario', 'Sofía Ninaja'],
        ['vocal', 'Hernán Cáceres'],
      ]);
    });

    it('solo el administrador programa', async () => {
      for (const who of [T.carla, T.raul, T.diego]) await schedule(thesis.diego, {}, who).expect(403);
    });

    it('valida los datos', async () => {
      await schedule(thesis.diego, { startsAt: inHours(-2) }).expect(400);
      await schedule(thesis.diego, { startsAt: 'pronto' }).expect(400);
      await schedule(thesis.diego, { mode: 'mixta' }).expect(400);
      await schedule(thesis.diego, { place: 'A' }).expect(400);
      await schedule(thesis.diego, { extra: 1 }).expect(400);
      await schedule('0190a1b2-0000-7000-8000-000000000000').expect(400);
      await schedule('no-uuid').expect(400);
    });

    it('exige tesis en «sustentacion» con jurado completo', async () => {
      await http().patch(`/api/theses/${thesis.diego}`).set(admin()).send({ estado: 'jurado' }).expect(200);
      await schedule(thesis.diego).expect(409);

      await http().patch(`/api/theses/${thesis.diego}`).set(admin()).send({ estado: 'sustentacion' }).expect(200);
      await db.query(`DELETE FROM jury_members WHERE thesis_id = $1 AND role = 'vocal'`, [thesis.diego]);
      await schedule(thesis.diego).expect(409);
    });

    it('una tesis tiene una sola defensa', async () => {
      await schedule(thesis.diego).expect(201);
      await schedule(thesis.diego, { startsAt: inHours(100) }).expect(409);
    });

    it('un miembro del jurado no puede tener dos defensas con menos de 2 horas de diferencia', async () => {
      await schedule(thesis.diego, { startsAt: inHours(48) }).expect(201);
      // Mariana comparte a Raúl con Diego.
      await schedule(thesis.mariana, { startsAt: inHours(49) }).expect(409);
      await schedule(thesis.mariana, { startsAt: inHours(47.5) }).expect(409);
      await schedule(thesis.mariana, { startsAt: inHours(50.5) }).expect(201);
      // Jorge tiene otro jurado: puede coincidir exactamente.
      await schedule(thesis.jorge, { startsAt: inHours(48) }).expect(201);
    });

    it('dos programaciones simultáneas que se cruzan: una entra y la otra recibe 409', async () => {
      const [a, b] = await Promise.all([
        schedule(thesis.diego, { startsAt: inHours(72) }),
        schedule(thesis.mariana, { startsAt: inHours(72) }),
      ]);
      expect([a.status, b.status].sort((x, y) => x - y)).toEqual([201, 409]);
    });
  });

  describe('reprogramar y cancelar', () => {
    let id: string;

    beforeEach(async () => {
      id = (await schedule(thesis.diego, { startsAt: inHours(48) }).expect(201)).body.id;
    });

    const patch = (body: object, who = T.admin) => http().patch(`/api/defenses/${id}`).set(bearer(who)).send(body);

    it('admite como máximo dos reprogramaciones de fecha', async () => {
      const first = await patch({ startsAt: inHours(96) }).expect(200);
      expect(first.body.rescheduleCount).toBe(1);
      const second = await patch({ startsAt: inHours(120) }).expect(200);
      expect(second.body.rescheduleCount).toBe(2);

      const third = await patch({ startsAt: inHours(144) }).expect(409);
      expect(third.body.message).toContain('reprogramada 2 veces');

      // Cambiar solo el lugar o la modalidad no consume una reprogramación.
      const lugar = await patch({ place: 'Otro auditorio' }).expect(200);
      expect(lugar.body).toMatchObject({ place: 'Otro auditorio', rescheduleCount: 2 });
    });

    it('cambia fecha, lugar, modalidad y nota', async () => {
      const res = await patch({ startsAt: inHours(96), mode: 'virtual', place: 'https://meet.example/sala', note: 'Cambio de sala' }).expect(200);
      expect(res.body).toMatchObject({ mode: 'virtual', place: 'https://meet.example/sala', note: 'Cambio de sala' });
      expect(new Date(res.body.startsAt).getTime()).toBeGreaterThan(Date.now() + 90 * 3_600_000);
    });

    it('valida y respeta el cruce de horarios, sin chocar consigo misma', async () => {
      await patch({ startsAt: inHours(-1) }).expect(400);
      await patch({ startsAt: inHours(48.5) }).expect(200); // se mueve cerca de su propio horario
      await schedule(thesis.mariana, { startsAt: inHours(80) }).expect(201);
      await patch({ startsAt: inHours(81) }).expect(409); // choca con la de Mariana (comparten a Raúl)
      await patch({ thesisId: thesis.jorge }).expect(400);
    });

    it('solo el administrador reprograma o cancela', async () => {
      await patch({ place: 'Otro' }, T.carla).expect(403);
      await patch({ place: 'Otro' }, T.raul).expect(403);
      await http().delete(`/api/defenses/${id}`).set(bearer(T.carla)).expect(403);
    });

    it('cancelar libera la tesis para programar de nuevo', async () => {
      await http().delete(`/api/defenses/${id}`).set(admin()).expect(204);
      await http().delete(`/api/defenses/${id}`).set(admin()).expect(404);
      await http().get(`/api/defenses/${id}`).set(admin()).expect(404);
      await schedule(thesis.diego).expect(201);
    });

    it('una defensa ya realizada no se modifica ni se cancela', async () => {
      await pastDate(id);
      await http().post(`/api/defenses/${id}/hold`).set(admin()).expect(200);
      await patch({ place: 'Otro' }).expect(409);
      await http().delete(`/api/defenses/${id}`).set(admin()).expect(409);
    });
  });

  describe('dar por realizada', () => {
    let id: string;

    beforeEach(async () => {
      id = (await schedule(thesis.diego, { startsAt: inHours(48) }).expect(201)).body.id;
    });

    const hold = (who: string) => http().post(`/api/defenses/${id}/hold`).set(bearer(who));

    it('no antes de la fecha', async () => {
      await hold(T.admin).expect(409);
      await hold(T.raul).expect(409);
    });

    it('el administrador o el presidente del jurado la dan por realizada', async () => {
      await pastDate(id);
      const res = await hold(T.raul).expect(200); // Raúl es presidente
      expect(res.body.status).toBe('realizada');
      expect(res.body.heldAt).toBeTruthy();
      await hold(T.admin).expect(409); // ya realizada
    });

    it('otros miembros del jurado, el tutor y el estudiante no pueden', async () => {
      await pastDate(id);
      for (const who of [T.sofia, T.hernan, T.carla, T.diego, T.lucia]) await hold(who).expect(403);
      await hold(T.admin).expect(200);
    });

    it('el administrador también puede', async () => {
      await pastDate(id);
      await hold(T.admin).expect(200);
    });
  });

  describe('consulta y visibilidad', () => {
    let diegoDefense: string;
    let jorgeDefense: string;

    beforeEach(async () => {
      diegoDefense = (await schedule(thesis.diego, { startsAt: inHours(48) }).expect(201)).body.id;
      jorgeDefense = (await schedule(thesis.jorge, { startsAt: inHours(24), mode: 'virtual', place: 'Zoom' }).expect(201)).body.id;
    });

    const list = (who: string, qs = '') => http().get(`/api/defenses${qs}`).set(bearer(who));
    const idsOf = (res: { body: { data: { id: string }[] } }) => res.body.data.map((d) => d.id);

    it('el administrador ve todas, ordenadas por fecha', async () => {
      expect(idsOf(await list(T.admin).expect(200))).toEqual([jorgeDefense, diegoDefense]);
    });

    it('cada quien ve las de las tesis a las que tiene acceso', async () => {
      expect(idsOf(await list(T.diego).expect(200))).toEqual([diegoDefense]); // estudiante
      expect(idsOf(await list(T.carla).expect(200))).toEqual([diegoDefense]); // asesora
      expect(idsOf(await list(T.raul).expect(200))).toEqual([diegoDefense]); // jurado
      expect(idsOf(await list(T.hernan).expect(200))).toEqual([diegoDefense]); // docente-jurado
      expect(idsOf(await list(T.edwin).expect(200))).toEqual([jorgeDefense]); // asesor de Jorge
      expect((await list(T.mariana).expect(200)).body.total).toBe(0);
      expect((await list(T.cesar).expect(200)).body.total).toBe(1);
    });

    it('el detalle respeta el acceso', async () => {
      for (const who of [T.diego, T.carla, T.raul, T.sofia, T.hernan, T.admin]) {
        await http().get(`/api/defenses/${diegoDefense}`).set(bearer(who)).expect(200);
      }
      for (const who of [T.mariana, T.lucia, T.cesar, T.jorge]) {
        await http().get(`/api/defenses/${diegoDefense}`).set(bearer(who)).expect(403);
      }
      await http().get('/api/defenses/0190a1b2-0000-7000-8000-000000000000').set(admin()).expect(404);
      await http().get('/api/defenses/xyz').set(admin()).expect(400);
    });

    it('filtra por estado y fecha, y pagina', async () => {
      await pastDate(jorgeDefense);
      await http().post(`/api/defenses/${jorgeDefense}/hold`).set(admin()).expect(200);

      expect(idsOf(await list(T.admin, '?estado=realizada'))).toEqual([jorgeDefense]);
      expect(idsOf(await list(T.admin, '?estado=programada'))).toEqual([diegoDefense]);
      expect(idsOf(await list(T.admin, `?desde=${encodeURIComponent(inHours(10))}`))).toEqual([diegoDefense]);
      expect(idsOf(await list(T.admin, `?hasta=${encodeURIComponent(inHours(10))}`))).toEqual([jorgeDefense]);

      const page = await list(T.admin, '?limite=1&pagina=2').expect(200);
      expect(page.body).toMatchObject({ total: 2, page: 2, limit: 1 });
      await list(T.admin, '?estado=rara').expect(400);
      await list(T.admin, '?limite=500').expect(400);
      await list(T.admin, '?desde=ayer').expect(400);
    });

    it('filtra por tesis sin saltarse el acceso', async () => {
      expect(idsOf(await list(T.admin, `?tesisId=${thesis.jorge}`).expect(200))).toEqual([jorgeDefense]);
      expect(idsOf(await list(T.carla, `?tesisId=${thesis.diego}`).expect(200))).toEqual([diegoDefense]);
      expect((await list(T.carla, `?tesisId=${thesis.jorge}`).expect(200)).body.total).toBe(0);
      await list(T.admin, '?tesisId=xyz').expect(400);
    });

    it('filtra por miembro del jurado sin saltarse el acceso', async () => {
      expect(idsOf(await list(T.admin, `?juryMember=${ids.raul}`).expect(200))).toEqual([diegoDefense]);
      expect(idsOf(await list(T.admin, `?juryMember=${ids.cesar}`).expect(200))).toEqual([jorgeDefense]);
      expect((await list(T.carla, `?juryMember=${ids.cesar}`).expect(200)).body.total).toBe(0);
      await list(T.admin, '?juryMember=xyz').expect(400);
    });
  });

  describe('cronograma', () => {
    const agenda = async (who: string) =>
      ((await http().get('/api/schedule').set(bearer(who)).expect(200)).body.data as { kind: string; title: string; location: string; ref: { type: string } }[]).filter(
        (i) => i.kind === 'sustentacion',
      );

    it('la defensa programada aparece a quien corresponde y desaparece al realizarse', async () => {
      const id = (await schedule(thesis.diego, { place: 'Auditorio A' }).expect(201)).body.id;

      for (const who of [T.diego, T.carla, T.raul, T.hernan, T.admin]) {
        const items = await agenda(who);
        expect(items).toHaveLength(1);
        expect(items[0]).toMatchObject({ title: 'Defensa: Diego Mamani Peralta', location: 'Auditorio A', ref: { type: 'defense' } });
      }
      for (const who of [T.mariana, T.lucia, T.cesar]) expect(await agenda(who)).toHaveLength(0);

      await pastDate(id);
      await http().post(`/api/defenses/${id}/hold`).set(admin()).expect(200);
      expect(await agenda(T.diego)).toHaveLength(0);
    });
  });
});
