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
};

describe('Historial de cambios (e2e)', () => {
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
    await http().patch(`/api/usuarios/${ids.carla}`).set(bearer(T.admin)).send({ rol: 'docente' }).expect(200);
    const res = await http()
      .post('/api/tesis')
      .set(bearer(T.admin))
      .send({
        estudianteId: ids.diego,
        titulo: 'Modelo predictivo de deserción universitaria',
        linea: 'Ciencia de datos',
        modalidad: 'tesis',
        periodo: '2026-II',
        tutores: [{ tutorId: ids.carla, rol: 'asesor' }],
      })
      .expect(201);
    tesisId = res.body.id;
  });

  afterAll(async () => {
    await app.close();
  });

  const history = (who: string, query = '') =>
    http().get(`/api/tesis/${tesisId}/historial${query}`).set(bearer(who));

  it('registra el alta de la tesis con quién la hizo', async () => {
    const res = await history(T.admin, '?entidad=tesis').expect(200);
    expect(res.body.elementos).toHaveLength(1);
    expect(res.body.elementos[0]).toMatchObject({
      accion: 'crear',
      entidad: 'tesis',
      actor: { id: ids.admin, nombre: 'Coordinación', rol: 'administrador' },
    });
    expect(res.body.elementos[0].cambios.titulo).toEqual({ desde: null, hasta: 'Modelo predictivo de deserción universitaria' });
  });

  it('guarda cada cambio de tema con el valor anterior, el nuevo y el autor', async () => {
    await http().patch(`/api/tesis/${tesisId}`).set(bearer(T.admin)).send({ titulo: 'Tema corregido de la tesis' }).expect(200);

    const res = await history(T.admin, '?entidad=tesis').expect(200);
    const [ultimo, creado] = res.body.elementos;
    expect(creado.accion).toBe('crear');
    expect(ultimo).toMatchObject({ accion: 'actualizar', actor: { id: ids.admin } });
    expect(ultimo.cambios).toEqual({
      titulo: { desde: 'Modelo predictivo de deserción universitaria', hasta: 'Tema corregido de la tesis' },
    });
  });

  it('atribuye el cambio de estado al asesor que lo hizo', async () => {
    await http().patch(`/api/tesis/${tesisId}`).set(bearer(T.carla)).send({ estado: 'en_desarrollo' }).expect(200);

    const res = await history(T.admin, '?entidad=tesis').expect(200);
    expect(res.body.elementos[0]).toMatchObject({ accion: 'actualizar', actor: { id: ids.carla, rol: 'docente' } });
    expect(res.body.elementos[0].cambios).toEqual({ estado: { desde: 'propuesta', hasta: 'en_desarrollo' } });
  });

  it('no registra un guardado sin cambios reales', async () => {
    await http().patch(`/api/tesis/${tesisId}`).set(bearer(T.admin)).send({ titulo: 'Modelo predictivo de deserción universitaria' }).expect(200);
    const res = await history(T.admin, '?entidad=tesis').expect(200);
    expect(res.body.elementos).toHaveLength(1);
  });

  it('incluye los tutores asignados y quitados', async () => {
    await http().delete(`/api/tesis/${tesisId}/tutores/${ids.carla}`).set(bearer(T.admin)).expect(204);
    const res = await history(T.admin, '?entidad=tesis_tutores').expect(200);
    expect(res.body.elementos.map((i: { accion: string }) => i.accion)).toEqual(['eliminar', 'crear']);
  });

  it('el estudiante dueño y su asesor ven el historial; otro estudiante no', async () => {
    await history(T.diego).expect(200);
    await history(T.carla).expect(200);
    await history(T.mariana).expect(403);
  });

  it('quien no es coordinación no ve datos de usuarios ni de evaluación', async () => {
    const res = await history(T.diego).expect(200);
    expect(res.body.elementos.length).toBeGreaterThan(0);
    expect(res.body.elementos.every((i: { entidad: string }) => ['tesis', 'tesis_tutores'].includes(i.entidad))).toBe(true);
  });

  it('el historial global es solo para administración y filtra por autor', async () => {
    await http().get('/api/auditoria').set(bearer(T.diego)).expect(403);
    const res = await http().get(`/api/auditoria?actorId=${ids.admin}&entidad=tesis`).set(bearer(T.admin)).expect(200);
    expect(res.body.total).toBeGreaterThan(0);
    expect(res.body.elementos.every((i: { actor: { id: string } }) => i.actor.id === ids.admin)).toBe(true);
  });

  it('registra el cambio de rol de un usuario y no el último acceso', async () => {
    const res = await http().get(`/api/auditoria?entidad=usuarios&entidadId=${ids.carla}`).set(bearer(T.admin)).expect(200);
    const cambioRol = res.body.elementos.find((i: { accion: string }) => i.accion === 'actualizar');
    expect(cambioRol.cambios).toEqual({ rol: { desde: 'universitario', hasta: 'docente' } });
    expect(JSON.stringify(res.body)).not.toContain('lastAccessAt');
  });

  it('el historial no se puede editar ni borrar', async () => {
    await expect(db.query('UPDATE "registro_auditoria" SET "entidad" = \'x\'')).rejects.toThrow();
    await expect(db.query('DELETE FROM "registro_auditoria"')).rejects.toThrow();
  });
});
