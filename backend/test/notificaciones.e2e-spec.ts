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

const pdf = () => Buffer.from('%PDF-1.4\ncontenido\n%%EOF');
const days = (n: number) => new Date(Date.now() + n * 86_400_000).toISOString();

interface Aviso {
  id: string;
  tipo: string;
  titulo: string;
  detalle: string;
  enlace: string | null;
  leidaEn: string | null;
}

describe('Notificaciones (e2e)', () => {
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
    tesisId = (
      await http()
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
        .expect(201)
    ).body.id;
  });

  afterAll(async () => {
    await app.close();
  });

  const inbox = async (who: string, qs = '') =>
    (await http().get(`/api/notificaciones${qs}`).set(bearer(who)).expect(200)).body as {
      datos: Aviso[];
      total: number;
      noLeidas: number;
    };

  it('avisa al docente que lo asignaron como tutor', async () => {
    const box = await inbox(T.carla);
    expect(box.noLeidas).toBe(1);
    expect(box.datos[0]).toMatchObject({ tipo: 'asignacion', titulo: 'Te asignaron como asesor principal', enlace: '/mis-estudiantes' });
    expect(box.datos[0].detalle).toContain('Diego Mamani Peralta');
    expect((await inbox(T.admin)).total).toBe(0); // quien hizo el cambio no se avisa a sí mismo
  });

  it('sigue el ciclo de una tarea: asignada, entregada como avance y revisada', async () => {
    // Con el tema aprobado se abre el perfil, donde cae el avance de la entrega.
    await http().patch(`/api/tesis/${tesisId}`).set(bearer(T.carla)).send({ estado: 'tema_aprobado' }).expect(200);
    const asignacion = await http()
      .post('/api/asignaciones')
      .set(bearer(T.carla))
      .send({ titulo: 'Capítulo II', venceEn: days(5), tesisIds: [tesisId] })
      .expect(201);
    const tareaId = asignacion.body.tasks[0].id as string;

    let diego = await inbox(T.diego);
    expect(diego.datos[0]).toMatchObject({ tipo: 'tarea', titulo: 'Nueva tarea: Capítulo II', enlace: `/tareas/${tareaId}` });

    const avance = await http()
      .post(`/api/tesis/${tesisId}/documentos/perfil/avances`)
      .set(bearer(T.diego))
      .field('tareaId', tareaId)
      .attach('file', pdf(), 'avance.pdf')
      .expect(201);
    const carla = await inbox(T.carla);
    expect(carla.datos[0]).toMatchObject({
      tipo: 'entrega',
      titulo: 'Nuevo avance del perfil',
      enlace: `/mis-estudiantes/${tesisId}`,
    });
    expect(carla.datos[0].detalle).toBe('Diego Mamani Peralta · v1');

    // Una sola notificación al cerrar la revisión, no una por observación.
    await http()
      .post(`/api/tesis/avances/${avance.body.id}/revision`)
      .set(bearer(T.carla))
      .send({ decision: 'observado', comentario: 'Falta el marco teórico' })
      .expect(200);
    diego = await inbox(T.diego);
    expect(diego.datos[0]).toMatchObject({
      tipo: 'revision',
      titulo: 'Tu avance del perfil tiene observaciones',
      enlace: '/mi-proyecto',
    });
  });

  it('avisa al estudiante de los cambios de estado y de las reuniones', async () => {
    await http().patch(`/api/tesis/${tesisId}`).set(bearer(T.carla)).send({ estado: 'en_desarrollo' }).expect(200);
    await http()
      .post('/api/eventos')
      .set(bearer(T.carla))
      .send({ tipo: 'reunion', titulo: 'Seguimiento', iniciaEn: days(2), lugar: 'Oficina 3', tesisId })
      .expect(201);

    const box = await inbox(T.diego);
    expect(box.datos.map((n) => n.tipo)).toEqual(['reunion', 'estado']);
    expect(box.datos[1].titulo).toBe('Tu tesis pasó a «En desarrollo»');
    expect(box.datos[0].detalle).toContain('Oficina 3');
    expect((await inbox(T.mariana)).total).toBe(0);
  });

  it('marca como leídas una o todas, solo las propias', async () => {
    await http().patch(`/api/tesis/${tesisId}`).set(bearer(T.carla)).send({ estado: 'en_desarrollo' }).expect(200);
    await http().patch(`/api/tesis/${tesisId}`).set(bearer(T.carla)).send({ estado: 'en_revision' }).expect(200);

    let box = await inbox(T.diego);
    expect(box.noLeidas).toBe(2);
    const [first] = box.datos;

    await http().post(`/api/notificaciones/${first.id}/leer`).set(bearer(T.mariana)).expect(404);
    const read = await http().post(`/api/notificaciones/${first.id}/leer`).set(bearer(T.diego)).expect(200);
    expect(read.body.leidaEn).not.toBeNull();
    await http().post(`/api/notificaciones/${first.id}/leer`).set(bearer(T.diego)).expect(200); // idempotente

    box = await inbox(T.diego, '?noLeidas=true');
    expect(box).toMatchObject({ noLeidas: 1, total: 1 });

    expect((await http().post('/api/notificaciones/leer-todas').set(bearer(T.diego)).expect(200)).body).toEqual({ actualizadas: 1 });
    expect((await inbox(T.diego)).noLeidas).toBe(0);
  });

  it('no deja rastro en la auditoría', async () => {
    const filas = await db.query(`SELECT count(*)::int AS n FROM registro_auditoria WHERE entidad = 'notificaciones'`);
    expect(filas).toEqual([{ n: 0 }]);
  });
});
