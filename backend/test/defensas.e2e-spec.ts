import { vi } from 'vitest';
import type { DataSource } from 'typeorm';
import { aprobarProyecto, bearer, crearAppDePrueba, reiniciarBaseDatos, token } from './helpers.js';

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
  let app: Awaited<ReturnType<typeof crearAppDePrueba>>['app'];
  let db: DataSource;
  let http: Awaited<ReturnType<typeof crearAppDePrueba>>['http'];
  const ids: Record<string, string> = {};
  const tesis: Record<string, string> = {};

  beforeAll(async () => {
    ({ app, db, http } = await crearAppDePrueba());
  });

  beforeEach(async () => {
    await reiniciarBaseDatos(db);
    for (const [nombre, t] of Object.entries(T)) {
      ids[nombre] = (await http().get('/api/auth/yo').set(bearer(t))).body.id;
    }
    const rol = (who: string, r: string) =>
      http().patch(`/api/usuarios/${ids[who]}`).set(bearer(T.admin)).send({ rol: r }).expect(200);
    for (const d of ['carla', 'hernan', 'lucia', 'edwin', 'ana', 'beto']) await rol(d, 'docente');
    for (const j of ['raul', 'sofia', 'cesar']) await rol(j, 'jurado');

    /** Tesis lista para sustentar: con jurado completo y en estado «sustentacion». */
    const ready = async (estudiante: string, tutor: string, jurado: [string, string, string]) => {
      const id = (
        await http()
          .post('/api/tesis')
          .set(bearer(T.admin))
          .send({
            estudianteId: ids[estudiante],
            titulo: `Tesis de ${estudiante}`,
            linea: 'Ciencia de datos',
            modalidad: 'tesis',
            periodo: '2026-II',
            tutores: [{ tutorId: ids[tutor], rol: 'asesor' }],
          })
          .expect(201)
      ).body.id as string;
      await http().patch(`/api/tesis/${id}`).set(bearer(T.admin)).send({ estado: 'en_revision' }).expect(200);
      await http()
        .put(`/api/tesis/${id}/jurado`)
        .set(bearer(T.admin))
        .send({ juradoIds: [ids[jurado[0]], ids[jurado[1]], ids[jurado[2]]] })
        .expect(200);
      await aprobarProyecto(db, id);
      await http().patch(`/api/tesis/${id}`).set(bearer(T.admin)).send({ estado: 'sustentacion' }).expect(200);
      return id;
    };
    tesis.diego = await ready('diego', 'carla', ['raul', 'sofia', 'hernan']);
    tesis.mariana = await ready('mariana', 'carla', ['raul', 'lucia', 'edwin']); // comparte a Raúl con Diego
    tesis.jorge = await ready('jorge', 'edwin', ['ana', 'beto', 'cesar']); // jurado distinto
  });

  afterAll(async () => {
    await reiniciarBaseDatos(db);
    await app.close();
  });

  const admin = () => bearer(T.admin);

  const schedule = (id: string, over: Record<string, unknown> = {}, who = T.admin) =>
    http()
      .post('/api/defensas')
      .set(bearer(who))
      .send({ tesisId: id, iniciaEn: inHours(48), modalidad: 'presencial', lugar: 'Auditorio A', ...over });

  const pastDate = (defenseId: string) =>
    db.query(`UPDATE defensas SET inicia_en = now() - interval '1 hour' WHERE id = $1`, [defenseId]);

  describe('programar', () => {
    it('programa la defensa y devuelve el tribunal sin cargos, ordenado por nombre', async () => {
      const res = await schedule(tesis.diego, { anotacion: 'Traer proyector' }).expect(201);
      expect(res.body).toMatchObject({
        estado: 'programada',
        modalidad: 'presencial',
        lugar: 'Auditorio A',
        anotacion: 'Traer proyector',
        realizadaEn: null,
        estudiante: { nombre: 'Diego Mamani Peralta' },
        tesis: { id: tesis.diego, estado: 'sustentacion' },
      });
      expect(res.body.jurado.map((j: { nombre: string }) => j.nombre)).toEqual([
        'Hernán Cáceres', 'Raúl Ticona', 'Sofía Ninaja',
      ]);
    });

    it('solo el administrador programa', async () => {
      for (const who of [T.carla, T.raul, T.diego]) await schedule(tesis.diego, {}, who).expect(403);
    });

    it('valida los datos', async () => {
      await schedule(tesis.diego, { iniciaEn: inHours(-2) }).expect(400);
      await schedule(tesis.diego, { iniciaEn: 'pronto' }).expect(400);
      await schedule(tesis.diego, { modalidad: 'mixta' }).expect(400);
      await schedule(tesis.diego, { lugar: 'A' }).expect(400);
      await schedule(tesis.diego, { extra: 1 }).expect(400);
      await schedule('0190a1b2-0000-7000-8000-000000000000').expect(400);
      await schedule('no-uuid').expect(400);
    });

    it('exige tesis en «sustentacion» con jurado completo', async () => {
      await http().patch(`/api/tesis/${tesis.diego}`).set(admin()).send({ estado: 'jurado' }).expect(200);
      await schedule(tesis.diego).expect(409);

      await http().patch(`/api/tesis/${tesis.diego}`).set(admin()).send({ estado: 'sustentacion' }).expect(200);
      await db.query(`DELETE FROM miembros_jurado WHERE tesis_id = $1 AND jurado_id = $2`, [tesis.diego, ids.hernan]);
      await schedule(tesis.diego).expect(409);
    });

    it('una tesis tiene una sola defensa', async () => {
      await schedule(tesis.diego).expect(201);
      await schedule(tesis.diego, { iniciaEn: inHours(100) }).expect(409);
    });

    it('un miembro del jurado no puede tener dos defensas con menos de 2 horas de diferencia', async () => {
      await schedule(tesis.diego, { iniciaEn: inHours(48) }).expect(201);
      // Mariana comparte a Raúl con Diego.
      await schedule(tesis.mariana, { iniciaEn: inHours(49) }).expect(409);
      await schedule(tesis.mariana, { iniciaEn: inHours(47.5) }).expect(409);
      await schedule(tesis.mariana, { iniciaEn: inHours(50.5) }).expect(201);
      // Jorge tiene otro jurado: puede coincidir exactamente.
      await schedule(tesis.jorge, { iniciaEn: inHours(48) }).expect(201);
    });

    it('dos programaciones simultáneas que se cruzan: una entra y la otra recibe 409', async () => {
      const [a, b] = await Promise.all([
        schedule(tesis.diego, { iniciaEn: inHours(72) }),
        schedule(tesis.mariana, { iniciaEn: inHours(72) }),
      ]);
      expect([a.status, b.status].sort((x, y) => x - y)).toEqual([201, 409]);
    });
  });

  describe('reprogramar y cancelar', () => {
    let id: string;

    beforeEach(async () => {
      id = (await schedule(tesis.diego, { iniciaEn: inHours(48) }).expect(201)).body.id;
    });

    const patch = (body: object, who = T.admin) => http().patch(`/api/defensas/${id}`).set(bearer(who)).send(body);

    it('admite como máximo dos reprogramaciones de fecha', async () => {
      const first = await patch({ iniciaEn: inHours(96) }).expect(200);
      expect(first.body.cantidadReprogramaciones).toBe(1);
      const second = await patch({ iniciaEn: inHours(120) }).expect(200);
      expect(second.body.cantidadReprogramaciones).toBe(2);

      const third = await patch({ iniciaEn: inHours(144) }).expect(409);
      expect(third.body.mensaje).toContain('reprogramada 2 veces');

      // Cambiar solo el lugar o la modalidad no consume una reprogramación.
      const lugar = await patch({ lugar: 'Otro auditorio' }).expect(200);
      expect(lugar.body).toMatchObject({ lugar: 'Otro auditorio', cantidadReprogramaciones: 2 });
    });

    it('cambia fecha, lugar, modalidad y nota', async () => {
      const res = await patch({ iniciaEn: inHours(96), modalidad: 'virtual', lugar: 'https://meet.example/sala', anotacion: 'Cambio de sala' }).expect(200);
      expect(res.body).toMatchObject({ modalidad: 'virtual', lugar: 'https://meet.example/sala', anotacion: 'Cambio de sala' });
      expect(new Date(res.body.iniciaEn).getTime()).toBeGreaterThan(Date.now() + 90 * 3_600_000);
    });

    it('valida y respeta el cruce de horarios, sin chocar consigo misma', async () => {
      await patch({ iniciaEn: inHours(-1) }).expect(400);
      await patch({ iniciaEn: inHours(48.5) }).expect(200); // se mueve cerca de su propio horario
      await schedule(tesis.mariana, { iniciaEn: inHours(80) }).expect(201);
      await patch({ iniciaEn: inHours(81) }).expect(409); // choca con la de Mariana (comparten a Raúl)
      await patch({ tesisId: tesis.jorge }).expect(400);
    });

    it('solo el administrador reprograma o cancela', async () => {
      await patch({ lugar: 'Otro' }, T.carla).expect(403);
      await patch({ lugar: 'Otro' }, T.raul).expect(403);
      await http().delete(`/api/defensas/${id}`).set(bearer(T.carla)).expect(403);
    });

    it('cancelar libera la tesis para programar de nuevo', async () => {
      await http().delete(`/api/defensas/${id}`).set(admin()).expect(204);
      await http().delete(`/api/defensas/${id}`).set(admin()).expect(404);
      await http().get(`/api/defensas/${id}`).set(admin()).expect(404);
      await schedule(tesis.diego).expect(201);
    });

    it('una defensa ya realizada no se modifica ni se cancela', async () => {
      await pastDate(id);
      await http().post(`/api/defensas/${id}/realizar`).set(admin()).expect(200);
      await patch({ lugar: 'Otro' }).expect(409);
      await http().delete(`/api/defensas/${id}`).set(admin()).expect(409);
    });
  });

  describe('dar por realizada', () => {
    let id: string;

    beforeEach(async () => {
      id = (await schedule(tesis.diego, { iniciaEn: inHours(48) }).expect(201)).body.id;
    });

    const hold = (who: string) => http().post(`/api/defensas/${id}/realizar`).set(bearer(who));

    it('no antes de la fecha', async () => {
      await hold(T.admin).expect(409);
      await hold(T.raul).expect(409);
    });

    it('el administrador o cualquier miembro del tribunal la dan por realizada', async () => {
      await pastDate(id);
      const res = await hold(T.raul).expect(200); // Raúl es del tribunal
      expect(res.body.estado).toBe('realizada');
      expect(res.body.realizadaEn).toBeTruthy();
      await hold(T.admin).expect(409); // ya realizada
    });

    it('el tutor, el estudiante y quien no es del tribunal no pueden', async () => {
      await pastDate(id);
      for (const who of [T.carla, T.diego, T.lucia]) await hold(who).expect(403);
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
      diegoDefense = (await schedule(tesis.diego, { iniciaEn: inHours(48) }).expect(201)).body.id;
      jorgeDefense = (await schedule(tesis.jorge, { iniciaEn: inHours(24), modalidad: 'virtual', lugar: 'Zoom' }).expect(201)).body.id;
    });

    const list = (who: string, qs = '') => http().get(`/api/defensas${qs}`).set(bearer(who));
    const idsOf = (res: { body: { datos: { id: string }[] } }) => res.body.datos.map((d) => d.id);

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
        await http().get(`/api/defensas/${diegoDefense}`).set(bearer(who)).expect(200);
      }
      for (const who of [T.mariana, T.lucia, T.cesar, T.jorge]) {
        await http().get(`/api/defensas/${diegoDefense}`).set(bearer(who)).expect(403);
      }
      await http().get('/api/defensas/0190a1b2-0000-7000-8000-000000000000').set(admin()).expect(404);
      await http().get('/api/defensas/xyz').set(admin()).expect(400);
    });

    it('filtra por estado y fecha, y pagina', async () => {
      await pastDate(jorgeDefense);
      await http().post(`/api/defensas/${jorgeDefense}/realizar`).set(admin()).expect(200);

      expect(idsOf(await list(T.admin, '?estado=realizada'))).toEqual([jorgeDefense]);
      expect(idsOf(await list(T.admin, '?estado=programada'))).toEqual([diegoDefense]);
      expect(idsOf(await list(T.admin, `?desde=${encodeURIComponent(inHours(10))}`))).toEqual([diegoDefense]);
      expect(idsOf(await list(T.admin, `?hasta=${encodeURIComponent(inHours(10))}`))).toEqual([jorgeDefense]);

      const pagina = await list(T.admin, '?limite=1&pagina=2').expect(200);
      expect(pagina.body).toMatchObject({ total: 2, pagina: 2, limite: 1 });
      await list(T.admin, '?estado=rara').expect(400);
      await list(T.admin, '?limite=500').expect(400);
      await list(T.admin, '?desde=ayer').expect(400);
    });

    it('filtra por tesis sin saltarse el acceso', async () => {
      expect(idsOf(await list(T.admin, `?tesisId=${tesis.jorge}`).expect(200))).toEqual([jorgeDefense]);
      expect(idsOf(await list(T.carla, `?tesisId=${tesis.diego}`).expect(200))).toEqual([diegoDefense]);
      expect((await list(T.carla, `?tesisId=${tesis.jorge}`).expect(200)).body.total).toBe(0);
      await list(T.admin, '?tesisId=xyz').expect(400);
    });

    it('filtra por miembro del jurado sin saltarse el acceso', async () => {
      expect(idsOf(await list(T.admin, `?juradoId=${ids.raul}`).expect(200))).toEqual([diegoDefense]);
      expect(idsOf(await list(T.admin, `?juradoId=${ids.cesar}`).expect(200))).toEqual([jorgeDefense]);
      expect((await list(T.carla, `?juradoId=${ids.cesar}`).expect(200)).body.total).toBe(0);
      await list(T.admin, '?juradoId=xyz').expect(400);
    });
  });

  describe('cronograma', () => {
    const agenda = async (who: string) =>
      ((await http().get('/api/cronograma').set(bearer(who)).expect(200)).body.datos as { tipo: string; titulo: string; lugar: string; ref: { tipo: string } }[]).filter(
        (i) => i.tipo === 'sustentacion',
      );

    it('la defensa programada aparece a quien corresponde y desaparece al realizarse', async () => {
      const id = (await schedule(tesis.diego, { lugar: 'Auditorio A' }).expect(201)).body.id;

      for (const who of [T.diego, T.carla, T.raul, T.hernan, T.admin]) {
        const items = await agenda(who);
        expect(items).toHaveLength(1);
        expect(items[0]).toMatchObject({ titulo: 'Defensa: Diego Mamani Peralta', lugar: 'Auditorio A', ref: { tipo: 'defensa' } });
      }
      for (const who of [T.mariana, T.lucia, T.cesar]) expect(await agenda(who)).toHaveLength(0);

      await pastDate(id);
      await http().post(`/api/defensas/${id}/realizar`).set(admin()).expect(200);
      expect(await agenda(T.diego)).toHaveLength(0);
    });
  });
});
