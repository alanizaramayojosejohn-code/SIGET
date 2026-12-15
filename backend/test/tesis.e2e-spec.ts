import { vi } from 'vitest';
import type { DataSource } from 'typeorm';
import { bearer, crearAppDePrueba, reiniciarBaseDatos, token } from './helpers.js';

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
};

describe('Tesis y tutores (e2e)', () => {
  let app: Awaited<ReturnType<typeof crearAppDePrueba>>['app'];
  let db: DataSource;
  let http: Awaited<ReturnType<typeof crearAppDePrueba>>['http'];
  const ids: Record<string, string> = {};

  /** Registra a todos los usuarios, les fija rol y devuelve sus ids. */
  async function sembrarUsuarios() {
    for (const [nombre, t] of Object.entries(T)) {
      const res = await http().get('/api/auth/yo').set(bearer(t));
      ids[nombre] = res.body.id;
    }
    const asignarRol = (who: string, rol: string) =>
      http().patch(`/api/usuarios/${ids[who]}`).set(bearer(T.admin)).send({ rol }).expect(200);
    await asignarRol('carla', 'docente');
    await asignarRol('hernan', 'docente');
    await asignarRol('lucia', 'docente');
    await asignarRol('raul', 'jurado');
  }

  const cuerpoTesis = (over: Record<string, unknown> = {}) => ({
    estudianteId: ids.diego,
    titulo: 'Modelo predictivo de deserción universitaria',
    linea: 'Ciencia de datos',
    modalidad: 'tesis',
    periodo: '2026-II',
    ...over,
  });

  const crearTesis = async (over: Record<string, unknown> = {}) =>
    http().post('/api/tesis').set(bearer(T.admin)).send(cuerpoTesis(over));

  beforeAll(async () => {
    ({ app, db, http } = await crearAppDePrueba());
  });

  beforeEach(async () => {
    await reiniciarBaseDatos(db);
    await sembrarUsuarios();
  });

  afterAll(async () => {
    await app.close();
  });

  describe('registro (administrador)', () => {
    it('crea la tesis con código de expediente y tutores', async () => {
      const res = await crearTesis({
        tutores: [
          { tutorId: ids.carla, rol: 'asesor' },
          { tutorId: ids.hernan, rol: 'coasesor' },
        ],
      }).then((r) => {
        expect(r.status).toBe(201);
        return r;
      });

      expect(res.body.codigo).toBe(`EXP-${new Date().getFullYear()}-0001`);
      expect(res.body.estado).toBe('propuesta');
      expect(res.body.id).toMatch(/^[0-9a-f-]{36}$/);
      expect(res.body.estudiante).toMatchObject({ id: ids.diego, nombre: 'Diego Mamani Peralta' });
      expect(res.body.tutores.map((t: { rol: string }) => t.rol)).toEqual(['asesor', 'coasesor']);

      const second = await crearTesis({ estudianteId: ids.mariana });
      expect(second.body.codigo).toBe(`EXP-${new Date().getFullYear()}-0002`);
    });

    it('solo el administrador puede registrar', async () => {
      await http().post('/api/tesis').set(bearer(T.carla)).send(cuerpoTesis()).expect(403);
      await http().post('/api/tesis').set(bearer(T.diego)).send(cuerpoTesis()).expect(403);
    });

    it('valida el cuerpo', async () => {
      await crearTesis({ periodo: '2026-III' }).then((r) => expect(r.status).toBe(400));
      await crearTesis({ modalidad: 'otra' }).then((r) => expect(r.status).toBe(400));
      await crearTesis({ titulo: 'x' }).then((r) => expect(r.status).toBe(400));
      await crearTesis({ estudianteId: 'no-uuid' }).then((r) => expect(r.status).toBe(400));
    });

    it('exige un estudiante universitario', async () => {
      await crearTesis({ estudianteId: ids.carla }).then((r) => expect(r.status).toBe(400));
      await crearTesis({ estudianteId: '0190a1b2-0000-7000-8000-000000000000' }).then((r) =>
        expect(r.status).toBe(400),
      );
    });

    it('un estudiante tiene una sola tesis', async () => {
      await crearTesis().then((r) => expect(r.status).toBe(201));
      await crearTesis({ titulo: 'Otra tesis distinta' }).then((r) => expect(r.status).toBe(409));
    });

    it('valida los tutores: docentes, sin repetir y un solo asesor', async () => {
      await crearTesis({ tutores: [{ tutorId: ids.raul, rol: 'asesor' }] }).then((r) => expect(r.status).toBe(400));
      await crearTesis({
        tutores: [
          { tutorId: ids.carla, rol: 'asesor' },
          { tutorId: ids.carla, rol: 'coasesor' },
        ],
      }).then((r) => expect(r.status).toBe(400));
      await crearTesis({
        tutores: [
          { tutorId: ids.carla, rol: 'asesor' },
          { tutorId: ids.hernan, rol: 'asesor' },
        ],
      }).then((r) => expect(r.status).toBe(400));
      // Nada quedó a medias: la tesis no se creó.
      expect(await db.query('SELECT count(*)::int AS n FROM "tesis"')).toEqual([{ n: 0 }]);
    });
  });

  describe('visibilidad por rol', () => {
    let diegoThesis: string;
    let marianaThesis: string;

    beforeEach(async () => {
      diegoThesis = (await crearTesis({ tutores: [{ tutorId: ids.carla, rol: 'asesor' }] })).body.id;
      marianaThesis = (
        await crearTesis({
          estudianteId: ids.mariana,
          titulo: 'Arquitectura de microservicios',
          tutores: [{ tutorId: ids.hernan, rol: 'asesor' }],
        })
      ).body.id;
    });

    it('el administrador ve todas', async () => {
      const res = await http().get('/api/tesis').set(bearer(T.admin)).expect(200);
      expect(res.body.total).toBe(2);
    });

    it('el docente solo ve las que asesora', async () => {
      const res = await http().get('/api/tesis').set(bearer(T.carla)).expect(200);
      expect(res.body.datos.map((t: { id: string }) => t.id)).toEqual([diegoThesis]);
      await http().get(`/api/tesis/${diegoThesis}`).set(bearer(T.carla)).expect(200);
      await http().get(`/api/tesis/${marianaThesis}`).set(bearer(T.carla)).expect(403);
    });

    it('el universitario ve solo la suya, con sus tutores', async () => {
      const mine = await http().get('/api/tesis/mia').set(bearer(T.diego)).expect(200);
      expect(mine.body.id).toBe(diegoThesis);
      expect(mine.body.tutores[0]).toMatchObject({ nombre: 'Carla Meneses', rol: 'asesor' });

      const list = await http().get('/api/tesis').set(bearer(T.diego)).expect(200);
      expect(list.body.total).toBe(1);
      await http().get(`/api/tesis/${marianaThesis}`).set(bearer(T.diego)).expect(403);
    });

    it('/mine responde 404 si el estudiante aún no tiene tesis y 403 a otros roles', async () => {
      await db.query('TRUNCATE TABLE "tesis_tutores", "tesis" CASCADE');
      await http().get('/api/tesis/mia').set(bearer(T.diego)).expect(404);
      await http().get('/api/tesis/mia').set(bearer(T.carla)).expect(403);
    });

    it('el jurado no ve tesis hasta que se le designe', async () => {
      const res = await http().get('/api/tesis').set(bearer(T.raul)).expect(200);
      expect(res.body.total).toBe(0);
      await http().get(`/api/tesis/${diegoThesis}`).set(bearer(T.raul)).expect(403);
    });

    it('filtra, busca y pagina', async () => {
      const admin = (qs: string) => http().get(`/api/tesis?${qs}`).set(bearer(T.admin));
      expect((await admin('q=microservicios')).body.total).toBe(1);
      expect((await admin('q=mariana')).body.total).toBe(1);
      expect((await admin('q=EXP-')).body.total).toBe(2);
      expect((await admin('q=%25')).body.total).toBe(0); // el comodín % se trata como texto
      expect((await admin('estado=en_revision')).body.total).toBe(0);

      const pagina = await admin('limite=1&pagina=2');
      expect(pagina.body).toMatchObject({ total: 2, pagina: 2, limite: 1 });
      expect(pagina.body.datos).toHaveLength(1);
      await admin('limite=500').then((r) => expect(r.status).toBe(400));
      await admin('estado=rara').then((r) => expect(r.status).toBe(400));
    });

    it('404 si la tesis no existe y 400 si el id no es UUID', async () => {
      await http().get('/api/tesis/0190a1b2-0000-7000-8000-000000000000').set(bearer(T.admin)).expect(404);
      await http().get('/api/tesis/xyz').set(bearer(T.admin)).expect(400);
    });
  });

  describe('actualización', () => {
    let id: string;

    beforeEach(async () => {
      id = (await crearTesis({ tutores: [{ tutorId: ids.carla, rol: 'asesor' }] })).body.id;
    });

    const patch = (who: string, body: object) => http().patch(`/api/tesis/${id}`).set(bearer(who)).send(body);

    it('el administrador edita cualquier campo', async () => {
      const res = await patch(T.admin, { estado: 'tema_aprobado', titulo: 'Título corregido de la tesis' }).expect(200);
      expect(res.body).toMatchObject({ estado: 'tema_aprobado', titulo: 'Título corregido de la tesis' });
    });

    it('el asesor mueve el estado dentro de lo permitido', async () => {
      await patch(T.carla, { estado: 'en_desarrollo' }).expect(200);
      await patch(T.carla, { estado: 'en_revision' }).expect(200);
    });

    it('el asesor no puede fijar estados de coordinación ni editar otros campos', async () => {
      await patch(T.carla, { estado: 'jurado' }).expect(403);
      await patch(T.carla, { estado: 'aprobada' }).expect(403);
      await patch(T.carla, { titulo: 'Nuevo título para la tesis' }).expect(403);
    });

    it('un docente que no es su asesor no puede actualizar', async () => {
      await patch(T.hernan, { estado: 'en_desarrollo' }).expect(403);
    });

    it('un coasesor tampoco (solo el asesor)', async () => {
      await http().put(`/api/tesis/${id}/tutores/${ids.hernan}`).set(bearer(T.admin)).send({ rol: 'coasesor' }).expect(200);
      await patch(T.hernan, { estado: 'en_desarrollo' }).expect(403);
    });

    it('el universitario no puede actualizar', async () => {
      await patch(T.diego, { estado: 'en_revision' }).expect(403);
    });

    it('rechaza estados y campos desconocidos', async () => {
      await patch(T.admin, { estado: 'volando' }).expect(400);
      await patch(T.admin, { codigo: 'EXP-1' }).expect(400);
    });
  });

  describe('tutores de una tesis', () => {
    let id: string;

    beforeEach(async () => {
      id = (await crearTesis()).body.id;
    });

    const put = (tutor: string, rol: string, who = T.admin) =>
      http().put(`/api/tesis/${id}/tutores/${ids[tutor]}`).set(bearer(who)).send({ rol });

    it('asigna, cambia de rol y quita', async () => {
      const added = await put('carla', 'asesor').expect(200);
      expect(added.body.tutores).toHaveLength(1);

      await put('carla', 'metodologo').expect(200);
      const changed = await http().get(`/api/tesis/${id}`).set(bearer(T.admin));
      expect(changed.body.tutores).toEqual([expect.objectContaining({ rol: 'metodologo' })]);

      await http().delete(`/api/tesis/${id}/tutores/${ids.carla}`).set(bearer(T.admin)).expect(204);
      await http().delete(`/api/tesis/${id}/tutores/${ids.carla}`).set(bearer(T.admin)).expect(404);
    });

    it('no admite dos asesores, ni al cambiar de rol', async () => {
      await put('carla', 'asesor').expect(200);
      await put('hernan', 'asesor').expect(409);
      await put('hernan', 'coasesor').expect(200);
      await put('hernan', 'asesor').expect(409);
    });

    it('solo se asignan docentes', async () => {
      await put('raul', 'asesor').expect(400);
      await put('diego', 'coasesor').expect(400);
    });

    it('solo el administrador gestiona tutores', async () => {
      await put('carla', 'asesor', T.carla).expect(403);
      await http().delete(`/api/tesis/${id}/tutores/${ids.carla}`).set(bearer(T.diego)).expect(403);
    });

    it('un tutor asignado ve la tesis, y deja de verla al quitarlo', async () => {
      await http().get(`/api/tesis/${id}`).set(bearer(T.lucia)).expect(403);
      await put('lucia', 'metodologo').expect(200);
      await http().get(`/api/tesis/${id}`).set(bearer(T.lucia)).expect(200);
      await http().delete(`/api/tesis/${id}/tutores/${ids.lucia}`).set(bearer(T.admin)).expect(204);
      await http().get(`/api/tesis/${id}`).set(bearer(T.lucia)).expect(403);
    });
  });

  describe('perfil de usuarios', () => {
    it('el administrador fija código universitario y área, y lista solo docentes', async () => {
      await http().patch(`/api/usuarios/${ids.diego}`).set(bearer(T.admin)).send({ codigoEstudiante: '2019-45088' }).expect(200);
      await http().patch(`/api/usuarios/${ids.carla}`).set(bearer(T.admin)).send({ area: 'Ciencia de datos' }).expect(200);

      const docentes = await http().get('/api/usuarios?rol=docente').set(bearer(T.admin)).expect(200);
      expect(docentes.body).toHaveLength(3);
      await http().get('/api/usuarios?rol=rey').set(bearer(T.admin)).expect(400);

      await crearTesis();
      const mine = await http().get('/api/tesis/mia').set(bearer(T.diego));
      expect(mine.body.estudiante.codigoEstudiante).toBe('2019-45088');
    });

    it('rechaza códigos mal formados y duplicados', async () => {
      await http().patch(`/api/usuarios/${ids.diego}`).set(bearer(T.admin)).send({ codigoEstudiante: '123' }).expect(400);
      await http().patch(`/api/usuarios/${ids.diego}`).set(bearer(T.admin)).send({ codigoEstudiante: '2019-45088' }).expect(200);
      await http().patch(`/api/usuarios/${ids.mariana}`).set(bearer(T.admin)).send({ codigoEstudiante: '2019-45088' }).expect(409);
    });
  });

  describe('tema del estudiante (crea su proyecto de grado)', () => {
    const tema = (over: Record<string, unknown> = {}) => ({
      titulo: 'Detección temprana de deserción',
      descripcion: 'Modelo que anticipa el abandono con datos académicos del primer año.',
      linea: 'Ciencia de datos',
      modalidad: 'tesis',
      ...over,
    });
    const registrar = (who = T.diego, over: Record<string, unknown> = {}) =>
      http().post('/api/tesis/mia').set(bearer(who)).send(tema(over));

    it('sin asesor, el tema queda aprobado y se abre el perfil', async () => {
      const res = await registrar().expect(201);
      expect(res.body).toMatchObject({
        titulo: 'Detección temprana de deserción',
        descripcion: expect.stringContaining('abandono'),
        estado: 'tema_aprobado',
        tutores: [],
      });
      expect(res.body.periodo).toMatch(/^\d{4}-(I|II)$/);

      const docs = await http().get(`/api/tesis/${res.body.id}/documentos`).set(bearer(T.diego)).expect(200);
      expect(docs.body.perfil).toMatchObject({ tipo: 'perfil', estado: 'en_desarrollo' });
    });

    it('con asesor reservado, queda a la espera de su aprobación y lo toma para su tesis', async () => {
      await http().put(`/api/usuarios/${ids.diego}/asesores/${ids.carla}`).set(bearer(T.admin)).send({ rol: 'asesor' }).expect(200);
      const res = await registrar().expect(201);
      expect(res.body.estado).toBe('propuesta');
      expect(res.body.tutores).toMatchObject([{ id: ids.carla, rol: 'asesor' }]);
    });

    it('un estudiante registra un solo tema; los demás roles no lo hacen', async () => {
      await registrar().expect(201);
      await registrar().expect(409);
      await registrar(T.carla).expect(403);
      await registrar(T.mariana, { titulo: 'x' }).expect(400);
    });

    it('el asesor observa el tema, el estudiante lo corrige y el asesor lo aprueba', async () => {
      await http().put(`/api/usuarios/${ids.diego}/asesores/${ids.carla}`).set(bearer(T.admin)).send({ rol: 'asesor' }).expect(200);
      const id = (await registrar().expect(201)).body.id as string;
      const decidir = (who: string, body: object) =>
        http().post(`/api/tesis/${id}/dictamen-tema`).set(bearer(who)).send(body);

      await decidir(T.hernan, { decision: 'aprobado' }).expect(403);
      await decidir(T.carla, { decision: 'observado' }).expect(400);
      const observado = await decidir(T.carla, { decision: 'observado', comentario: 'Acota la población de estudio' }).expect(200);
      expect(observado.body).toMatchObject({ estado: 'observada', observacionTema: 'Acota la población de estudio' });

      const corregido = await http()
        .patch('/api/tesis/mia')
        .set(bearer(T.diego))
        .send({ descripcion: 'Estudiantes de primer año de Ingeniería de Sistemas, cohortes 2022-2024.' })
        .expect(200);
      expect(corregido.body).toMatchObject({ estado: 'propuesta', observacionTema: '' });

      const aprobado = await decidir(T.carla, { decision: 'aprobado' }).expect(200);
      expect(aprobado.body.estado).toBe('tema_aprobado');

      // Aprobado el tema ya no se edita, y tampoco se vuelve a dictaminar.
      await http().patch('/api/tesis/mia').set(bearer(T.diego)).send({ titulo: 'Otro título distinto' }).expect(409);
      await decidir(T.carla, { decision: 'aprobado' }).expect(409);
    });
  });
});
