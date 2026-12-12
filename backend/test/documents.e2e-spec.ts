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
  sofia: token('j2', 'sofia@sistemas.edu.bo', true, 'Sofía Ninaja'),
  lucia: token('j3', 'lucia@sistemas.edu.bo', true, 'Lucía Paredes'),
};

const pdf = (extra = 'contenido') => Buffer.from(`%PDF-1.4\n${extra}\n%%EOF`);
const futuro = () => new Date(Date.now() + 7 * 86_400_000).toISOString();

describe('Documentos de etapa (e2e)', () => {
  let app: Awaited<ReturnType<typeof createTestApp>>['app'];
  let db: DataSource;
  let http: Awaited<ReturnType<typeof createTestApp>>['http'];
  const ids: Record<string, string> = {};
  const thesis: Record<string, string> = {};
  let perfilAvanceId = '';
  let observacionId = '';

  beforeAll(async () => {
    ({ app, db, http } = await createTestApp());
  });

  beforeEach(async () => {
    await resetDatabase(db);
    for (const [name, t] of Object.entries(T)) {
      ids[name] = (await http().get('/api/auth/me').set(bearer(t))).body.id;
    }
    const rol = (who: string, r: string) =>
      http().patch(`/api/users/${ids[who]}`).set(bearer(T.admin)).send({ role: r }).expect(200);
    for (const d of ['carla', 'hernan']) await rol(d, 'docente');
    for (const j of ['raul', 'sofia', 'lucia']) await rol(j, 'jurado');

    const crear = async (student: string, tutor: string) =>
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
    thesis.diego = await crear('diego', 'carla');
    thesis.mariana = await crear('mariana', 'hernan');
  });

  afterAll(async () => {
    await resetDatabase(db);
    await app.close();
  });

  const setStatus = (id: string, status: string) =>
    http().patch(`/api/theses/${id}`).set(bearer(T.admin)).send({ estado: status }).expect(200);

  const docs = (who: string, id = thesis.diego) => http().get(`/api/theses/${id}/documents`).set(bearer(who));

  const subir = (tipo: 'perfil' | 'proyecto', who = T.diego, file = pdf(), name = `${tipo}.pdf`, id = thesis.diego) =>
    http().post(`/api/theses/${id}/documents/${tipo}/advances`).set(bearer(who)).attach('file', file, name);

  const designarJurado = () =>
    http()
      .put(`/api/theses/${thesis.diego}/jury`)
      .set(bearer(T.admin))
      .send({ presidentId: ids.raul, secretaryId: ids.sofia, vocalId: ids.lucia })
      .expect(200);

  describe('tema y perfil', () => {
    it('el asesor principal aprueba el tema; otro docente no puede', async () => {
      await http()
        .patch(`/api/theses/${thesis.diego}`)
        .set(bearer(T.carla))
        .send({ estado: 'tema_aprobado' })
        .expect(200);

      // Hernán asesora otra tesis: no puede aprobar el tema de Diego.
      await http()
        .patch(`/api/theses/${thesis.diego}`)
        .set(bearer(T.hernan))
        .send({ estado: 'tema_aprobado' })
        .expect(403);
    });

    it('aprobado el tema se abre el perfil en desarrollo', async () => {
      await http()
        .patch(`/api/theses/${thesis.diego}`)
        .set(bearer(T.carla))
        .send({ estado: 'tema_aprobado' })
        .expect(200);

      const res = await docs(T.diego).expect(200);
      expect(res.body).toMatchObject({ fase: 'perfil', proyecto: null });
      expect(res.body.perfil).toMatchObject({ tipo: 'perfil', estado: 'en_desarrollo', currentVersion: 0 });
    });

    it('solo el estudiante dueño sube avances', async () => {
      await http()
        .patch(`/api/theses/${thesis.diego}`)
        .set(bearer(T.carla))
        .send({ estado: 'tema_aprobado' })
        .expect(200);

      await subir('perfil', T.mariana).expect(403);
      await subir('perfil', T.carla).expect(403);
      await subir('perfil', T.admin).expect(403);
      const v1 = await subir('perfil').expect(201);
      expect(v1.body).toMatchObject({ version: 1, originalName: 'perfil.pdf', origen: 'libre' });
    });

    it('emite avisos del ciclo documental', async () => {
      const inbox = async (who: string) =>
        (await http().get('/api/notifications').set(bearer(who)).expect(200)).body.data as {
          kind: string;
          title: string;
          detail: string;
        }[];

      await http()
        .patch(`/api/theses/${thesis.diego}`)
        .set(bearer(T.carla))
        .send({ estado: 'tema_aprobado' })
        .expect(200);

      const avance = (await subir('perfil').expect(201)).body.id as string;
      const nuevo = (await inbox(T.carla)).find((n) => n.kind === 'entrega');
      expect(nuevo).toMatchObject({ title: 'Nuevo avance del perfil' });
      expect(nuevo!.detail).toContain('v1');

      await http()
        .post(`/api/theses/${thesis.diego}/documents/perfil/submit`)
        .set(bearer(T.diego))
        .expect(200);
      expect((await inbox(T.carla))[0].title).toBe('El perfil está listo para revisar');

      await http()
        .post(`/api/theses/advances/${avance}/observations`)
        .set(bearer(T.carla))
        .send({ detail: 'Falta el marco teórico' })
        .expect(201);
      const observacion = (await inbox(T.diego)).find((n) => n.kind === 'revision');
      expect(observacion).toMatchObject({ title: 'Nueva observación en tu perfil' });
    });

    it('flujo completo: observación anclada, respuesta, aprobación del tutor y jurado', async () => {
      // Tema aprobado por el tutor.
      await http()
        .patch(`/api/theses/${thesis.diego}`)
        .set(bearer(T.carla))
        .send({ estado: 'tema_aprobado' })
        .expect(200);

      // Sube v1 y solicita revisión.
      perfilAvanceId = (await subir('perfil', T.diego, pdf('v1'), 'perfil-v1.pdf').expect(201)).body.id;
      await http()
        .post(`/api/theses/${thesis.diego}/documents/perfil/submit`)
        .set(bearer(T.diego))
        .expect(200);

      // En revisión no admite más versiones.
      await subir('perfil', T.diego, pdf('v2'), 'perfil-v2.pdf').expect(409);

      // El tutor deja una observación anclada (página + cita).
      const obs = await http()
        .post(`/api/theses/advances/${perfilAvanceId}/observations`)
        .set(bearer(T.carla))
        .send({ detail: 'Revisar el objetivo general', page: 2, quote: 'Objetivo general' })
        .expect(201);
      observacionId = obs.body.id;
      expect(obs.body).toMatchObject({ kind: 'anclada', page: 2, blocking: true, status: 'abierta' });

      // Con una observación bloqueante abierta no se puede aprobar.
      await http()
        .post(`/api/theses/${thesis.diego}/documents/perfil/tutor-decision`)
        .set(bearer(T.carla))
        .send({ decision: 'aprobado' })
        .expect(409);

      // El estudiante responde y el tutor la resuelve.
      await http()
        .patch(`/api/theses/advance-observations/${observacionId}`)
        .set(bearer(T.diego))
        .send({ accion: 'responder', comment: 'Corregido en la versión enviada' })
        .expect(200);
      await http()
        .patch(`/api/theses/advance-observations/${observacionId}`)
        .set(bearer(T.carla))
        .send({ accion: 'resolver' })
        .expect(200);

      // Ahora sí: el tutor aprueba.
      const aprobado = await http()
        .post(`/api/theses/${thesis.diego}/documents/perfil/tutor-decision`)
        .set(bearer(T.carla))
        .send({ decision: 'aprobado', comment: 'Cumple con lo solicitado' })
        .expect(200);
      expect(aprobado.body.perfil.estado).toBe('aprobado_tutor');

      // El jurado se designa y coordinación envía la versión aprobada.
      await designarJurado();
      await http()
        .post(`/api/theses/${thesis.diego}/documents/perfil/send-to-jury`)
        .set(bearer(T.admin))
        .expect(200);

      // Dos aprobaciones de tres alcanzan la mayoría: la etapa queda aprobada.
      const voto1 = await http()
        .post(`/api/theses/${thesis.diego}/documents/perfil/jury-decision`)
        .set(bearer(T.raul))
        .send({ decision: 'aprobado' })
        .expect(200);
      expect(voto1.body.resultado).toBe('pendiente');

      const voto2 = await http()
        .post(`/api/theses/${thesis.diego}/documents/perfil/jury-decision`)
        .set(bearer(T.sofia))
        .send({ decision: 'aprobado' })
        .expect(200);
      expect(voto2.body.resultado).toBe('aprobado');
      expect(voto2.body.documentos.perfil.estado).toBe('aprobado_jurado');
      expect(voto2.body.documentos.proyecto).toMatchObject({ tipo: 'proyecto', estado: 'en_desarrollo' });

      const detalle = await http().get(`/api/theses/${thesis.diego}`).set(bearer(T.admin)).expect(200);
      expect(detalle.body.estado).toBe('en_desarrollo');

      // El tercer voto llega tarde: la etapa ya está cerrada.
      await http()
        .post(`/api/theses/${thesis.diego}/documents/perfil/jury-decision`)
        .set(bearer(T.lucia))
        .send({ decision: 'aprobado' })
        .expect(409);
    });

    it('el proyecto aprobado por el jurado habilita la defensa', async () => {
      // Prepara el perfil aprobado por el jurado sin repetir el flujo entero.
      await http()
        .patch(`/api/theses/${thesis.diego}`)
        .set(bearer(T.carla))
        .send({ estado: 'tema_aprobado' })
        .expect(200);
      await subir('perfil').expect(201);
      await http()
        .post(`/api/theses/${thesis.diego}/documents/perfil/submit`)
        .set(bearer(T.diego))
        .expect(200);
      await http()
        .post(`/api/theses/${thesis.diego}/documents/perfil/tutor-decision`)
        .set(bearer(T.carla))
        .send({ decision: 'aprobado' })
        .expect(200);
      await designarJurado();
      await http()
        .post(`/api/theses/${thesis.diego}/documents/perfil/send-to-jury`)
        .set(bearer(T.admin))
        .expect(200);
      for (const who of [T.raul, T.sofia]) {
        await http()
          .post(`/api/theses/${thesis.diego}/documents/perfil/jury-decision`)
          .set(bearer(who))
          .send({ decision: 'aprobado' })
          .expect(200);
      }

      // Sin proyecto aprobado, aunque el estado diga «sustentacion», no se programa.
      await setStatus(thesis.diego, 'sustentacion');
      await http()
        .post('/api/defenses')
        .set(bearer(T.admin))
        .send({ thesisId: thesis.diego, startsAt: futuro(), mode: 'presencial', place: 'Aula 101' })
        .expect(409);

      // Flujo del proyecto: subir, revisar, aprobar tutor, enviar al jurado y aprobar.
      await setStatus(thesis.diego, 'en_desarrollo');
      await subir('proyecto').expect(201);
      await http()
        .post(`/api/theses/${thesis.diego}/documents/proyecto/submit`)
        .set(bearer(T.diego))
        .expect(200);
      await http()
        .post(`/api/theses/${thesis.diego}/documents/proyecto/tutor-decision`)
        .set(bearer(T.carla))
        .send({ decision: 'aprobado' })
        .expect(200);
      await http()
        .post(`/api/theses/${thesis.diego}/documents/proyecto/send-to-jury`)
        .set(bearer(T.admin))
        .expect(200);
      const resultado = await http()
        .post(`/api/theses/${thesis.diego}/documents/proyecto/jury-decision`)
        .set(bearer(T.raul))
        .send({ decision: 'aprobado' })
        .expect(200);
      expect(resultado.body.resultado).toBe('pendiente');

      const final = await http()
        .post(`/api/theses/${thesis.diego}/documents/proyecto/jury-decision`)
        .set(bearer(T.sofia))
        .send({ decision: 'aprobado' })
        .expect(200);
      expect(final.body.resultado).toBe('aprobado');

      const detalle = await http().get(`/api/theses/${thesis.diego}`).set(bearer(T.admin)).expect(200);
      expect(detalle.body.estado).toBe('sustentacion');

      // Ahora la defensa queda habilitada.
      await http()
        .post('/api/defenses')
        .set(bearer(T.admin))
        .send({ thesisId: thesis.diego, startsAt: futuro(), mode: 'presencial', place: 'Aula 101' })
        .expect(201);
    });

    it('un docente que no es asesor no dictamina la etapa', async () => {
      await http()
        .patch(`/api/theses/${thesis.diego}`)
        .set(bearer(T.carla))
        .send({ estado: 'tema_aprobado' })
        .expect(200);
      await subir('perfil').expect(201);
      await http()
        .post(`/api/theses/${thesis.diego}/documents/perfil/submit`)
        .set(bearer(T.diego))
        .expect(200);
      await http()
        .post(`/api/theses/${thesis.diego}/documents/perfil/tutor-decision`)
        .set(bearer(T.hernan))
        .send({ decision: 'aprobado' })
        .expect(403);
    });

    it('no se puede enviar al jurado sin la aprobación del tutor', async () => {
      await http()
        .patch(`/api/theses/${thesis.diego}`)
        .set(bearer(T.carla))
        .send({ estado: 'tema_aprobado' })
        .expect(200);
      await setStatus(thesis.diego, 'en_revision');
      await designarJurado();
      await http()
        .post(`/api/theses/${thesis.diego}/documents/perfil/send-to-jury`)
        .set(bearer(T.admin))
        .expect(409);
    });
  });
});
