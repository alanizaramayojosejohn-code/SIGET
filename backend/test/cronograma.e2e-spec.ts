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
  raul: token('j1', 'raul@sistemas.edu.bo', true, 'Raúl Ticona'),
};

const days = (n: number, hour = 10) => {
  const d = new Date(Date.now() + n * 86_400_000);
  d.setUTCHours(hour, 0, 0, 0);
  return d.toISOString();
};
const pdf = () => Buffer.from('%PDF-1.4\nx\n%%EOF');

describe('Cronograma (e2e)', () => {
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
    await rol('carla', 'docente');
    await rol('hernan', 'docente');
    await rol('raul', 'jurado');

    const mk = async (estudiante: string, tutor: string) =>
      (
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
    tesis.diego = await mk('diego', 'carla');
    tesis.mariana = await mk('mariana', 'hernan');
  });

  afterAll(async () => {
    await reiniciarBaseDatos(db);
    await app.close();
  });

  const createEvent = (who: string, body: Record<string, unknown>) =>
    http().post('/api/eventos').set(bearer(who)).send(body);

  const meeting = (who = T.carla, over: Record<string, unknown> = {}) =>
    createEvent(who, {
      tipo: 'reunion',
      titulo: 'Reunión de seguimiento',
      iniciaEn: days(2),
      lugar: 'Oficina de asesoría',
      tesisId: tesis.diego,
      ...over,
    });

  const milestone = (over: Record<string, unknown> = {}) =>
    createEvent(T.admin, { tipo: 'hito', titulo: 'Cierre de informes finales', iniciaEn: days(14), ...over });

  const schedule = async (who: string, qs = '') =>
    (await http().get(`/api/cronograma${qs}`).set(bearer(who)).expect(200)).body.datos as {
      tipo: string;
      titulo: string;
      detalle: string;
      iniciaEn: string;
      ref: { tipo: string; id: string };
      creadoPor?: { id: string; nombre: string } | null;
    }[];

  describe('crear eventos', () => {
    it('el docente cita a un estudiante que tutora', async () => {
      const res = await meeting().expect(201);
      expect(res.body).toMatchObject({
        tipo: 'reunion',
        titulo: 'Reunión de seguimiento',
        lugar: 'Oficina de asesoría',
        tesis: { id: tesis.diego, nombreEstudiante: 'Diego Mamani Peralta' },
        creadoPor: { nombre: 'Carla Meneses' },
      });
    });

    it('un docente no cita a estudiantes ajenos; el administrador sí', async () => {
      await meeting(T.carla, { tesisId: tesis.mariana }).expect(403);
      await meeting(T.admin, { tesisId: tesis.mariana }).expect(201);
    });

    it('solo el administrador crea hitos, y son globales', async () => {
      const res = await milestone().expect(201);
      expect(res.body).toMatchObject({ tipo: 'hito', tesis: null });
      await createEvent(T.carla, { tipo: 'hito', titulo: 'Intento', iniciaEn: days(3) }).expect(403);
      await milestone({ tesisId: tesis.diego }).expect(400);
    });

    it('estudiantes y jurado no crean eventos', async () => {
      await meeting(T.diego).expect(403);
      await meeting(T.raul).expect(403);
    });

    it('valida los datos', async () => {
      await meeting(T.carla, { tesisId: undefined }).expect(400);
      await meeting(T.carla, { tesisId: '0190a1b2-0000-7000-8000-000000000000' }).expect(400);
      await meeting(T.carla, { titulo: 'ab' }).expect(400);
      await meeting(T.carla, { iniciaEn: 'pronto' }).expect(400);
      await meeting(T.carla, { tipo: 'fiesta' }).expect(400);
      await meeting(T.carla, { extra: true }).expect(400);
    });

    it('la base de datos impide un hito con tesis o una reunión sin ella', async () => {
      const insert = (tipo: string, tesisId: string | null) =>
        db.query(
          `INSERT INTO eventos (id, tipo, titulo, inicia_en, tesis_id, creado_por) VALUES (gen_random_uuid(), $1, 'x', now(), $2, $3)`,
          [tipo, tesisId, ids.admin],
        );
      await expect(insert('hito', tesis.diego)).rejects.toThrow();
      await expect(insert('reunion', null)).rejects.toThrow();
    });
  });

  describe('editar y eliminar', () => {
    it('el creador edita y elimina; otro docente no; el administrador sí', async () => {
      const { id } = (await meeting().expect(201)).body;
      const patch = (who: string, body: object) => http().patch(`/api/eventos/${id}`).set(bearer(who)).send(body);

      const edited = await patch(T.carla, { titulo: 'Reunión reprogramada', iniciaEn: days(4) }).expect(200);
      expect(edited.body.titulo).toBe('Reunión reprogramada');
      await patch(T.hernan, { titulo: 'Intento ajeno' }).expect(403);
      await patch(T.admin, { lugar: 'Aula virtual' }).expect(200);
      await patch(T.diego, { titulo: 'No puedo' }).expect(403);
      await patch(T.carla, { tipo: 'hito' }).expect(400);
      await patch(T.carla, { tesisId: tesis.mariana }).expect(400);

      await http().delete(`/api/eventos/${id}`).set(bearer(T.hernan)).expect(403);
      await http().delete(`/api/eventos/${id}`).set(bearer(T.carla)).expect(204);
      await http().delete(`/api/eventos/${id}`).set(bearer(T.carla)).expect(404);
      await patch(T.carla, { titulo: 'Ya no existe' }).expect(404);
    });
  });

  describe('cronograma por rol', () => {
    let tareaId: string;

    beforeEach(async () => {
      await meeting().expect(201); // Carla ↔ Diego
      await meeting(T.hernan, { tesisId: tesis.mariana, titulo: 'Reunión con Mariana' }).expect(201);
      await milestone().expect(201);
      const a = await http()
        .post('/api/asignaciones')
        .set(bearer(T.carla))
        .send({ titulo: 'Capítulo II', venceEn: days(5), tesisIds: [tesis.diego] })
        .expect(201);
      tareaId = a.body.tasks[0].id;
    });

    it('el estudiante ve sus reuniones, los hitos y sus entregas abiertas, en orden', async () => {
      const items = await schedule(T.diego);
      expect(items.map((i) => [i.tipo, i.titulo])).toEqual([
        ['reunion', 'Reunión de seguimiento'],
        ['entrega', 'Entrega: Capítulo II'],
        ['hito', 'Cierre de informes finales'],
      ]);
      expect(items[1]).toMatchObject({ detalle: 'Carla Meneses', ref: { tipo: 'tarea', id: tareaId } });
      expect(items[0].creadoPor).toMatchObject({ nombre: 'Carla Meneses' });
      expect(items[1].creadoPor).toBeUndefined();
      expect(items.map((i) => i.iniciaEn)).toEqual(items.map((i) => i.iniciaEn).sort());
    });

    it('el estudiante no ve las reuniones de otros', async () => {
      const titles = (await schedule(T.mariana)).map((i) => i.titulo);
      expect(titles).toEqual(['Reunión con Mariana', 'Cierre de informes finales']);
    });

    it('el docente ve sus reuniones, los hitos y los vencimientos de sus entregas', async () => {
      const items = await schedule(T.carla);
      expect(items.map((i) => [i.tipo, i.titulo])).toEqual([
        ['reunion', 'Reunión de seguimiento'],
        ['entrega', 'Vence: Capítulo II'],
        ['hito', 'Cierre de informes finales'],
      ]);
      expect(items[1].detalle).toBe('1 estudiante sin entregar');
      expect((await schedule(T.hernan)).map((i) => i.titulo)).toEqual(['Reunión con Mariana', 'Cierre de informes finales']);
    });

    it('el jurado solo ve los hitos y el administrador, todos los eventos', async () => {
      expect((await schedule(T.raul)).map((i) => i.tipo)).toEqual(['hito']);
      expect((await schedule(T.admin)).map((i) => i.tipo).sort()).toEqual(['hito', 'reunion', 'reunion']);
    });

    it('la entrega deja de aparecer al entregar y vuelve si queda observada', async () => {
      // Con el tema aprobado se abre el perfil; el avance responde a la entrega.
      await http().patch(`/api/tesis/${tesis.diego}`).set(bearer(T.admin)).send({ estado: 'tema_aprobado' }).expect(200);
      await http()
        .post(`/api/tesis/${tesis.diego}/documentos/perfil/avances`)
        .set(bearer(T.diego))
        .field('tareaId', tareaId)
        .attach('file', pdf(), 'a.pdf')
        .expect(201);
      expect((await schedule(T.diego)).map((i) => i.tipo)).not.toContain('entrega');
      expect((await schedule(T.carla)).map((i) => i.tipo)).not.toContain('entrega');

      await db.query(`UPDATE tareas SET estado = 'observado' WHERE id = $1`, [tareaId]);
      expect((await schedule(T.diego)).map((i) => i.tipo)).toContain('entrega');
    });

    it('el detalle cuenta a los estudiantes que faltan por entregar', async () => {
      await http()
        .post('/api/asignaciones')
        .set(bearer(T.admin))
        .send({ titulo: 'Plan común', venceEn: days(6), tesisIds: [tesis.diego, tesis.mariana] })
        .expect(201);
      // Lo creó el administrador: no aparece en el cronograma de Carla.
      expect((await schedule(T.carla)).filter((i) => i.tipo === 'entrega')).toHaveLength(1);
      expect((await schedule(T.diego)).filter((i) => i.tipo === 'entrega')).toHaveLength(2);
    });
  });

  describe('rango de fechas', () => {
    it('por defecto muestra desde ahora hasta 60 días', async () => {
      await milestone({ titulo: 'Cerca', iniciaEn: days(10) }).expect(201);
      await milestone({ titulo: 'Muy lejos', iniciaEn: days(90) }).expect(201);
      await milestone({ titulo: 'Ya pasó', iniciaEn: days(-3) }).expect(201);
      expect((await schedule(T.diego)).map((i) => i.titulo)).toEqual(['Cerca']);
    });

    it('acepta un rango explícito', async () => {
      await milestone({ titulo: 'Ya pasó', iniciaEn: days(-3) }).expect(201);
      await milestone({ titulo: 'Muy lejos', iniciaEn: days(90) }).expect(201);
      const qs = `?desde=${encodeURIComponent(days(-10))}&hasta=${encodeURIComponent(days(100))}`;
      expect((await schedule(T.diego, qs)).map((i) => i.titulo)).toEqual(['Ya pasó', 'Muy lejos']);
    });

    it('rechaza rangos inválidos', async () => {
      const get = (qs: string) => http().get(`/api/cronograma${qs}`).set(bearer(T.diego));
      await get(`?desde=${encodeURIComponent(days(5))}&hasta=${encodeURIComponent(days(1))}`).expect(400);
      await get(`?desde=${encodeURIComponent(days(0))}&hasta=${encodeURIComponent(days(400))}`).expect(400);
      await get('?desde=ayer').expect(400);
    });
  });
});
