import { vi } from 'vitest';
import type { DataSource } from 'typeorm';
import { aprobarProyecto, bearer, checklistPerfil, crearAppDePrueba, reiniciarBaseDatos, token } from './helpers.js';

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
  let app: Awaited<ReturnType<typeof crearAppDePrueba>>['app'];
  let db: DataSource;
  let http: Awaited<ReturnType<typeof crearAppDePrueba>>['http'];
  const ids: Record<string, string> = {};
  let tesisId: string;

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
    for (const d of ['carla', 'hernan', 'lucia']) await rol(d, 'docente');
    for (const j of ['raul', 'sofia']) await rol(j, 'jurado');

    tesisId = (
      await http()
        .post('/api/tesis')
        .set(admin())
        .send({
          estudianteId: ids.diego,
          titulo: 'Modelo predictivo de deserción',
          linea: 'Ciencia de datos',
          modalidad: 'tesis',
          periodo: '2026-II',
          tutores: [{ tutorId: ids.carla, rol: 'asesor' }],
        })
        .expect(201)
    ).body.id;
  });

  afterAll(async () => {
    await reiniciarBaseDatos(db);
    await app.close();
  });

  const admin = () => bearer(T.admin);
  const patchThesis = (estado: string) =>
    http().patch(`/api/tesis/${tesisId}`).set(admin()).send({ estado: estado }).expect(200);

  /** Deja la tesis en `sustentacion` con jurado y una defensa programada. */
  async function scheduled() {
    await patchThesis('en_revision');
    await http()
      .put(`/api/tesis/${tesisId}/jurado`)
      .set(admin())
      .send({ juradoIds: [ids.raul, ids.sofia, ids.hernan] })
      .expect(200);
    await aprobarProyecto(db, tesisId);
    await patchThesis('sustentacion');
    return (
      await http()
        .post('/api/defensas')
        .set(admin())
        .send({ tesisId, iniciaEn: inHours(48), modalidad: 'presencial', lugar: 'Auditorio A' })
        .expect(201)
    ).body.id as string;
  }

  /** Igual, pero la defensa ya se realizó: el acta está abierta. */
  async function held() {
    const id = await scheduled();
    await db.query(`UPDATE defensas SET inicia_en = now() - interval '1 hour' WHERE id = $1`, [id]);
    await http().post(`/api/defensas/${id}/realizar`).set(admin()).expect(200);
    return id;
  }

  /** Registra la calificación final (0–100); al registrarla el acta queda cerrada. */
  const grade = (id: string, who: string, value: unknown, observaciones?: string) =>
    http()
      .put(`/api/defensas/${id}/nota`)
      .set(bearer(who))
      .send(observaciones === undefined ? { nota: value } : { nota: value, observaciones });
  const view = async (id: string, who: string) => (await http().get(`/api/defensas/${id}`).set(bearer(who)).expect(200)).body;
  const thesisStatus = async () => (await http().get(`/api/tesis/${tesisId}`).set(admin())).body.estado as string;

  describe('calificación final', () => {
    it('solo con la defensa ya realizada', async () => {
      const id = await scheduled();
      await grade(id, T.raul, 80).expect(409);
    });

    it('un solo registro califica y cierra el acta', async () => {
      const id = await held();
      const res = await grade(id, T.raul, 80).expect(200);
      expect(res.body.acta).toMatchObject({
        cerrada: true,
        notaFinal: 80,
        resultado: 'aprobado',
        calificadaPor: { id: ids.raul, nombre: 'Raúl Ticona' },
      });
      expect(res.body.jurado.every((j: object) => !('role' in j))).toBe(true);
      expect(await thesisStatus()).toBe('aprobada');
    });

    it('con 51 o más la tesis queda aprobada', async () => {
      const id = await held();
      expect((await grade(id, T.sofia, 51).expect(200)).body.acta).toMatchObject({ notaFinal: 51, resultado: 'aprobado' });
      expect(await thesisStatus()).toBe('aprobada');
    });

    it('con menos de 51 la tesis queda desaprobada', async () => {
      const id = await held();
      const res = await grade(id, T.hernan, 50.5).expect(200);
      expect(res.body.acta).toMatchObject({ notaFinal: 50.5, resultado: 'desaprobado' });
      expect(await thesisStatus()).toBe('desaprobada');
    });

    it('guarda las observaciones recortadas', async () => {
      const id = await held();
      const res = await grade(id, T.raul, 70, '  Buena exposición  ').expect(200);
      expect(res.body.acta.observaciones).toBe('Buena exposición');
    });

    it('valida la nota: de 0 a 100 con un decimal', async () => {
      const id = await held();
      for (const bad of [101, -1, 70.55, '70', null, undefined]) await grade(id, T.raul, bad).expect(400);
      await grade(id, T.raul, 70, 'x'.repeat(501)).expect(400);
      await http().put(`/api/defensas/${id}/nota`).set(bearer(T.raul)).send({}).expect(400);
      await http().put(`/api/defensas/${id}/nota`).set(bearer(T.raul)).send({ nota: 70, extra: 1 }).expect(400);
      expect((await view(id, T.admin)).acta.cerrada).toBe(false);
    });

    it('los extremos 0 y 100 son válidos', async () => {
      const id = await held();
      expect((await grade(id, T.raul, 100).expect(200)).body.acta.notaFinal).toBe(100);
    });

    it('lo registra un miembro del tribunal o el administrador; nadie más', async () => {
      const id = await held();
      for (const who of [T.carla, T.lucia, T.diego]) await grade(id, who, 70).expect(403);
      await grade('0190a1b2-0000-7000-8000-000000000000', T.raul, 70).expect(404);
      expect((await grade(id, T.admin, 70).expect(200)).body.acta.calificadaPor).toMatchObject({ nombre: 'Coordinación' });
    });

    it('queda definitivo: no se puede calificar dos veces', async () => {
      const id = await held();
      await grade(id, T.raul, 80).expect(200);
      await grade(id, T.sofia, 20).expect(409);
      await grade(id, T.admin, 20).expect(409);
      expect((await view(id, T.raul)).acta.notaFinal).toBe(80);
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
      await expect(db.query(`UPDATE defensas SET cerrada_en = now() WHERE id = $1`, [id])).rejects.toThrow();
      await expect(
        db.query(
          `UPDATE defensas SET cerrada_en = now(), nota_final = 101, result = 'aprobado' WHERE id = $1`,
          [id],
        ),
      ).rejects.toThrow();
    });
  });

  describe('visibilidad del acta', () => {
    it('abierta: nadie ve nota; cerrada: nota y resultado los ve cualquiera con acceso', async () => {
      const id = await held();
      for (const who of [T.raul, T.admin, T.carla, T.diego]) {
        expect((await view(id, who)).acta).toMatchObject({ cerrada: false, notaFinal: null, resultado: null });
      }
      await grade(id, T.raul, 80, 'Sólida').expect(200);

      for (const who of [T.diego, T.carla, T.sofia, T.admin]) {
        expect((await view(id, who)).acta).toMatchObject({ cerrada: true, notaFinal: 80, resultado: 'aprobado' });
      }
    });

    it('las observaciones las ven coordinación, tribunal y tutores; el estudiante no', async () => {
      const id = await held();
      await grade(id, T.raul, 80, 'Sólida').expect(200);
      for (const who of [T.admin, T.raul, T.sofia, T.carla]) {
        expect((await view(id, who)).acta.observaciones).toBe('Sólida');
      }
      expect((await view(id, T.diego)).acta).not.toHaveProperty('observations');
    });

    it('la lista filtra las actas abiertas y cerradas', async () => {
      const id = await held();
      const open = await http().get('/api/defensas?estado=realizada&cerrada=false').set(bearer(T.raul)).expect(200);
      expect(open.body.datos.map((d: { id: string }) => d.id)).toEqual([id]);
      expect((await http().get('/api/defensas?cerrada=true').set(admin()).expect(200)).body.total).toBe(0);

      await grade(id, T.raul, 80).expect(200);
      expect((await http().get('/api/defensas?cerrada=true').set(admin())).body.total).toBe(1);
      expect((await http().get('/api/defensas?cerrada=false').set(admin())).body.total).toBe(0);
      await http().get('/api/defensas?cerrada=quizas').set(admin()).expect(400);
    });
  });

  describe('recorrido completo de una tesis', () => {
    it('del tema al acta: tema → perfil → proyecto → defensa → aprobada', async () => {
      const doc = (tipo: string, accion: string) => `/api/tesis/${tesisId}/documentos/${tipo}/${accion}`;

      // Tema: lo registra el estudiante y lo aprueba el asesor.
      await http()
        .post(`/api/tesis/${tesisId}/dictamen-tema`)
        .set(bearer(T.carla))
        .send({ decision: 'aprobado' })
        .expect(200);
      expect(await thesisStatus()).toBe('tema_aprobado');

      // Perfil: el tutor aprueba el avance, el estudiante lo envía y coordinación designa y envía al tribunal.
      const enviarEtapa = async (tipo: string, archivo: string) => {
        const avance = (
          await http().post(doc(tipo, 'avances')).set(bearer(T.diego)).attach('file', pdf(), archivo).expect(201)
        ).body.id as string;
        await http().post(`/api/tesis/avances/${avance}/revision`).set(bearer(T.carla)).send({ decision: 'revisado' }).expect(200);
        await http().post(doc(tipo, 'envios')).set(bearer(T.diego)).send({ avanceId: avance }).expect(201);
      };
      await enviarEtapa('perfil', 'perfil.pdf');
      await http()
        .put(`/api/tesis/${tesisId}/jurado`)
        .set(admin())
        .send({ juradoIds: [ids.raul, ids.sofia, ids.hernan] })
        .expect(200);
      await http().post(doc('perfil', 'enviar-al-jurado')).set(admin()).expect(200);
      for (const who of JURY) {
        await http()
          .post(doc('perfil', 'dictamen-jurado'))
          .set(bearer(who))
          .send({ decision: 'aprobado', checklist: checklistPerfil() })
          .expect(200);
      }
      expect(await thesisStatus()).toBe('en_desarrollo');

      // Proyecto: con el tribunal ya designado, el envío va directo a los tribunales.
      await enviarEtapa('proyecto', 'proyecto.pdf');
      for (const who of JURY) {
        await http().post(doc('proyecto', 'dictamen-jurado')).set(bearer(who)).send({ decision: 'aprobado' }).expect(200);
      }
      expect(await thesisStatus()).toBe('sustentacion');


      // Programar, realizar y calificar: la nota final cierra el acta
      const defenseId = (
        await http()
          .post('/api/defensas')
          .set(admin())
          .send({ tesisId, iniciaEn: inHours(72), modalidad: 'virtual', lugar: 'Zoom institucional' })
          .expect(201)
      ).body.id as string;
      const agenda = await http().get('/api/cronograma').set(bearer(T.diego)).expect(200);
      expect(agenda.body.datos.map((i: { tipo: string }) => i.tipo)).toContain('sustentacion');

      await db.query(`UPDATE defensas SET inicia_en = now() - interval '1 hour' WHERE id = $1`, [defenseId]);
      await http().post(`/api/defensas/${defenseId}/realizar`).set(bearer(T.raul)).expect(200); // cualquier tribunal
      await grade(defenseId, T.hernan, 85).expect(200);

      expect(await thesisStatus()).toBe('aprobada');
      const final = await view(defenseId, T.diego);
      expect(final.acta).toMatchObject({ cerrada: true, notaFinal: 85, resultado: 'aprobado' });
    }, 30_000);
  });
});
