import { vi } from 'vitest';
import type { DataSource } from 'typeorm';
import { bearer, crearAppDePrueba, reiniciarBaseDatos, token } from './helpers.js';

vi.hoisted(() => {
  process.env.BOOTSTRAP_ADMIN_EMAIL = 'admin@sistemas.edu.bo';
});

const T = {
  admin: token('a1', 'admin@sistemas.edu.bo', true, 'Coordinación'),
  diego: token('s1', 'diego@sistemas.edu.bo', true, 'Diego Mamani Peralta'),
  carla: token('d1', 'carla@sistemas.edu.bo', true, 'Carla Meneses'),
};

describe('Catálogos (e2e)', () => {
  let app: Awaited<ReturnType<typeof crearAppDePrueba>>['app'];
  let db: DataSource;
  let http: Awaited<ReturnType<typeof crearAppDePrueba>>['http'];
  const ids: Record<string, string> = {};

  beforeAll(async () => {
    ({ app, db, http } = await crearAppDePrueba());
  });

  beforeEach(async () => {
    await reiniciarBaseDatos(db);
    for (const [nombre, t] of Object.entries(T)) {
      ids[nombre] = (await http().get('/api/auth/yo').set(bearer(t))).body.id;
    }
    await http().patch(`/api/usuarios/${ids.carla}`).set(bearer(T.admin)).send({ rol: 'docente' }).expect(200);
  });

  afterAll(async () => {
    await app.close();
  });

  const admin = () => bearer(T.admin);
  const createLine = (nombre: string, who = T.admin) => http().post('/api/catalogos/lineas').set(bearer(who)).send({ nombre: nombre });
  const crearTesis = (linea: string) =>
    http()
      .post('/api/tesis')
      .set(admin())
      .send({ estudianteId: ids.diego, titulo: 'Modelo predictivo de deserción', linea, modalidad: 'tesis', periodo: '2026-II' })
      .expect(201);

  describe('líneas de investigación', () => {
    it('el administrador las crea; cualquiera las lista en orden alfabético', async () => {
      await createLine('  Ingeniería   de software ').expect(201);
      await createLine('Ciencia de datos').expect(201);
      const res = await http().get('/api/catalogos/lineas').set(bearer(T.diego)).expect(200);
      expect(res.body.map((l: { nombre: string }) => l.nombre)).toEqual(['Ciencia de datos', 'Ingeniería de software']);
      expect(res.body[0]).toMatchObject({ activo: true, tesis: 0 });
    });

    it('solo el administrador las gestiona y no admite duplicados', async () => {
      await createLine('Redes', T.carla).expect(403);
      await createLine('Redes').expect(201);
      await createLine('  REDES ').expect(409);
      await createLine('x').expect(400);
    });

    it('cuenta las tesis de cada línea y al renombrar actualiza las tesis', async () => {
      const linea = (await createLine('Ciencia de datos').expect(201)).body;
      const tesis = (await crearTesis('ciencia de datos')).body;

      let list = (await http().get('/api/catalogos/lineas').set(admin()).expect(200)).body;
      expect(list[0].tesis).toBe(1);

      const renamed = await http().patch(`/api/catalogos/lineas/${linea.id}`).set(admin()).send({ nombre: 'Analítica de datos' }).expect(200);
      expect(renamed.body).toMatchObject({ nombre: 'Analítica de datos', tesis: 1 });
      expect((await http().get(`/api/tesis/${tesis.id}`).set(admin()).expect(200)).body.linea).toBe('Analítica de datos');

      list = (await http().get('/api/catalogos/lineas?activo=true').set(admin()).expect(200)).body;
      expect(list).toHaveLength(1);
    });

    it('una línea con tesis no se borra, se desactiva', async () => {
      const used = (await createLine('Ciencia de datos').expect(201)).body;
      const free = (await createLine('Redes').expect(201)).body;
      await crearTesis('Ciencia de datos');

      await http().delete(`/api/catalogos/lineas/${used.id}`).set(admin()).expect(409);
      await http().patch(`/api/catalogos/lineas/${used.id}`).set(admin()).send({ activo: false }).expect(200);
      await http().delete(`/api/catalogos/lineas/${free.id}`).set(admin()).expect(204);

      const activo = (await http().get('/api/catalogos/lineas?activo=true').set(admin()).expect(200)).body;
      expect(activo).toEqual([]);
      const inactive = (await http().get('/api/catalogos/lineas?activo=false').set(admin()).expect(200)).body;
      expect(inactive.map((l: { nombre: string }) => l.nombre)).toEqual(['Ciencia de datos']);
    });
  });

  describe('periodos académicos', () => {
    const createPeriod = (body: Record<string, unknown>) => http().post('/api/catalogos/periodos').set(admin()).send(body);

    it('crea periodos y mantiene uno solo vigente', async () => {
      const a = (await createPeriod({ codigo: '2026-I', iniciaEn: '2026-03-01', terminaEn: '2026-07-20', vigente: true }).expect(201)).body;
      const b = (await createPeriod({ codigo: '2026-II', iniciaEn: '2026-08-01', terminaEn: '2026-12-20' }).expect(201)).body;

      await http().patch(`/api/catalogos/periodos/${b.id}`).set(admin()).send({ vigente: true }).expect(200);
      const list = (await http().get('/api/catalogos/periodos').set(bearer(T.diego)).expect(200)).body;
      expect(list.map((p: { codigo: string; vigente: boolean }) => [p.codigo, p.vigente])).toEqual([
        ['2026-II', true],
        ['2026-I', false],
      ]);
      expect(list[1].id).toBe(a.id);
    });

    it('valida formato, fechas, duplicados y permisos', async () => {
      await createPeriod({ codigo: '2026-III', iniciaEn: '2026-03-01', terminaEn: '2026-07-20' }).expect(400);
      await createPeriod({ codigo: '2026-I', iniciaEn: '2026-07-20', terminaEn: '2026-03-01' }).expect(400);
      await createPeriod({ codigo: '2026-I', iniciaEn: '2026-03-01', terminaEn: '2026-07-20' }).expect(201);
      await createPeriod({ codigo: '2026-I', iniciaEn: '2026-03-02', terminaEn: '2026-07-21' }).expect(409);
      await http()
        .post('/api/catalogos/periodos')
        .set(bearer(T.carla))
        .send({ codigo: '2027-I', iniciaEn: '2027-03-01', terminaEn: '2027-07-20' })
        .expect(403);
    });
  });
});
