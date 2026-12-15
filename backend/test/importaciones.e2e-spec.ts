import { vi } from 'vitest';
import type { DataSource } from 'typeorm';
import { AprovisionadorCuentas } from '../src/core/autenticacion/aprovisionador-cuentas.js';
import { bearer, crearAppDePrueba, AprovisionadorFalso, reiniciarBaseDatos, token } from './helpers.js';

vi.hoisted(() => {
  process.env.BOOTSTRAP_ADMIN_EMAIL = 'admin@sistemas.edu.bo';
});

describe('Alta masiva de estudiantes (e2e)', () => {
  let app: Awaited<ReturnType<typeof crearAppDePrueba>>['app'];
  let db: DataSource;
  let http: Awaited<ReturnType<typeof crearAppDePrueba>>['http'];
  let fake: AprovisionadorFalso;

  const admin = token('a1', 'admin@sistemas.edu.bo');
  const carla = token('d1', 'carla.meneses@sistemas.edu.bo', true, 'Mg. Carla Meneses');
  let carlaId: string;

  const row = (over: Record<string, string> = {}) => ({
    nombres: 'Diego Andrés',
    apellidos: 'Mamani Peralta',
    carnet: '7777777',
    ...over,
  });
  const post = (body: object, who = admin) => http().post('/api/importaciones/estudiantes').set(bearer(who)).send(body);

  beforeAll(async () => {
    ({ app, db, http } = await crearAppDePrueba());
    fake = app.get(AprovisionadorCuentas) as AprovisionadorFalso;
  });

  beforeEach(async () => {
    await reiniciarBaseDatos(db);
    fake.cuentas.clear();
    await http().get('/api/auth/yo').set(bearer(admin));
    const me = await http().get('/api/auth/yo').set(bearer(carla));
    carlaId = me.body.id;
    await http().patch(`/api/usuarios/${carlaId}`).set(bearer(admin)).send({ rol: 'docente' }).expect(200);
  });

  afterAll(async () => {
    await app.close();
  });

  it('solo el administrador importa', async () => {
    await post({ filas: [row()] }, carla).expect(403);
  });

  it('valida el cuerpo', async () => {
    await post({ filas: [] }).expect(400);
    await post({ filas: [row({ extra: 'x' })] }).expect(400);
  });

  it('por defecto solo valida: no crea cuentas ni usuarios', async () => {
    const res = await post({ filas: [row()] }).expect(200);
    expect(res.body.soloValidar).toBe(true);
    expect(res.body.filas[0]).toMatchObject({ correo: 'diego.mamani@sistemas.edu.bo', estado: 'valida' });
    expect(fake.cuentas.size).toBe(0);
    expect(await db.query(`SELECT count(*)::int AS n FROM "usuarios" WHERE rol = 'universitario'`)).toEqual([{ n: 0 }]);
  });

  it('crea la cuenta con nombre.apellido y contraseña carnet+sisINF', async () => {
    const res = await post({ filas: [row({ codigo: '2019-45088' })], soloValidar: false }).expect(200);
    expect(res.body.resumen).toMatchObject({ total: 1, creadas: 1 });

    const [account] = [...fake.cuentas.values()];
    expect(account).toMatchObject({ correo: 'diego.mamani@sistemas.edu.bo', password: '7777777sisINF' });
    const [user] = await db.query(`SELECT * FROM "usuarios" WHERE correo = 'diego.mamani@sistemas.edu.bo'`);
    expect(user).toMatchObject({
      rol: 'universitario',
      codigo_estudiante: '2019-45088',
      debe_cambiar_password: true,
      uid_firebase: account.uid,
    });
  });

  it('añade un número cuando dos estudiantes dan el mismo correo', async () => {
    await post({ filas: [row()], soloValidar: false }).expect(200);
    const res = await post({
      filas: [row({ carnet: '8888888' }), row({ carnet: '9999999' })],
      soloValidar: false,
    }).expect(200);
    expect(res.body.filas.map((r: { correo: string }) => r.correo)).toEqual([
      'diego.mamani2@sistemas.edu.bo',
      'diego.mamani3@sistemas.edu.bo',
    ]);
    expect(res.body.filas[0].correoAjustado).toBe(true);
  });

  it('marca por fila los datos inválidos y crea solo las válidas', async () => {
    const res = await post({
      filas: [
        row({ nombres: 'Ana', apellidos: 'Quispe', carnet: '1111111', codigo: '2020-11111' }),
        row({ nombres: 'Luis', apellidos: 'Rojas', carnet: '1111111' }),
        row({ nombres: 'Eva', apellidos: 'Soto', carnet: '12' }),
        row({ nombres: 'Rosa', apellidos: 'Lima', carnet: '3333333', codigo: '2020-11111' }),
        row({ nombres: 'Pedro', apellidos: 'Cruz', carnet: '4444444', codigo: 'abc' }),
      ],
      soloValidar: false,
    }).expect(200);

    expect(res.body.filas.map((r: { estado: string }) => r.estado)).toEqual([
      'creada',
      'invalida',
      'invalida',
      'invalida',
      'invalida',
    ]);
    expect(res.body.filas[1].errores[0]).toMatch(/Carnet repetido/);
    expect(res.body.filas[2].errores[0]).toMatch(/Carnet inválido/);
    expect(res.body.filas[3].errores[0]).toMatch(/Código repetido/);
    expect(res.body.filas[4].errores[0]).toMatch(/formato/);
    expect(fake.cuentas.size).toBe(1);
  });

  it('rechaza correos y códigos que ya existen', async () => {
    await post({ filas: [row({ codigo: '2019-45088' })], soloValidar: false }).expect(200);
    const res = await post({
      filas: [row({ nombres: 'Otro', apellidos: 'Nombre', carnet: '5555555', codigo: '2019-45088' })],
    }).expect(200);
    expect(res.body.filas[0].errores[0]).toMatch(/ya está asignado/);
  });

  it('guarda carrera y mención, y reserva el asesor de la fila o el asesor por defecto', async () => {
    const res = await post({
      filas: [
        row({ carrera: 'Ingeniería de Sistemas', mencion: 'Software', asesor: 'Carla.Meneses@sistemas.edu.bo' }),
        row({ nombres: 'Ana', apellidos: 'Quispe', carnet: '1111111' }),
      ],
      asesorPorDefectoId: carlaId,
      soloValidar: false,
    }).expect(200);

    expect(res.body.filas.flatMap((r: { errores: string[] }) => r.errores)).toEqual([]);
    expect(res.body.resumen).toMatchObject({ creadas: 2, invalidas: 0 });

    // La importación no crea tesis: nacen cuando el estudiante registra su tema.
    expect(await db.query('SELECT count(*)::int AS n FROM tesis')).toEqual([{ n: 0 }]);
    const reservas = await db.query(`SELECT tutor_id, rol FROM asesorias_estudiante`);
    expect(reservas).toHaveLength(2);
    expect(reservas[0]).toMatchObject({ tutor_id: carlaId, rol: 'asesor' });

    const [diego] = await db.query(`SELECT carrera, mencion FROM usuarios WHERE correo = 'diego.mamani@sistemas.edu.bo'`);
    expect(diego).toEqual({ carrera: 'Ingeniería de Sistemas', mencion: 'Software' });
  });

  it('valida el asesor', async () => {
    const res = await post({
      filas: [
        row({ asesor: 'carla.meneses@sistemas.edu.bo' }),
        row({ nombres: 'Ana', carnet: '1111111', asesor: 'nadie@sistemas.edu.bo' }),
      ],
    }).expect(200);
    const errores = res.body.filas.map((r: { errores: string[] }) => r.errores.join(' | '));
    expect(errores[0]).toBe('');
    expect(errores[1]).toMatch(/no es un docente activo/);
  });

  it('respeta el cupo del asesor contando también las filas del mismo archivo', async () => {
    // El cupo en las pruebas es 2.
    const estudiante = (n: number) =>
      row({
        nombres: `Estudiante${['A', 'B', 'C'][n]}`,
        apellidos: 'Prueba',
        carnet: `100000${n}`,
        asesor: 'carla.meneses@sistemas.edu.bo',
      });
    const res = await post({ filas: [estudiante(0), estudiante(1), estudiante(2)], soloValidar: false }).expect(200);
    expect(res.body.filas.map((r: { estado: string }) => r.estado)).toEqual(['creada', 'creada', 'invalida']);
    expect(res.body.filas[2].errores[0]).toMatch(/máximo de 2 estudiantes/);
  });

  it('si ya existe una cuenta de Firebase con el correo, la fila falla sin dejar usuario', async () => {
    await fake.crearCuenta({ correo: 'diego.mamani@sistemas.edu.bo', password: 'otra-clave', nombre: 'Otro' });
    const res = await post({ filas: [row()], soloValidar: false }).expect(200);
    expect(res.body.filas[0]).toMatchObject({ estado: 'fallida' });
    expect(res.body.filas[0].errores[0]).toMatch(/cuenta de Firebase/);
    expect(await db.query(`SELECT count(*)::int AS n FROM "usuarios" WHERE correo = 'diego.mamani@sistemas.edu.bo'`)).toEqual([{ n: 0 }]);
  });

  describe('cambio obligatorio de contraseña', () => {
    let estudiante: string;

    beforeEach(async () => {
      await post({ filas: [row()], soloValidar: false }).expect(200);
      const [account] = [...fake.cuentas.values()];
      estudiante = token(account.uid, account.correo, true, account.nombre);
    });

    it('el perfil avisa y el resto de la API queda bloqueada', async () => {
      const me = await http().get('/api/auth/yo').set(bearer(estudiante)).expect(200);
      expect(me.body).toMatchObject({ rol: 'universitario', debeCambiarPassword: true });

      const bloqueado = await http().get('/api/tareas').set(bearer(estudiante)).expect(403);
      expect(bloqueado.body.codigo).toBe('DEBE_CAMBIAR_PASSWORD');
      await http().get('/api/tesis/mia').set(bearer(estudiante)).expect(403);
    });

    it('cambia la contraseña en Firebase y levanta el bloqueo', async () => {
      await http().get('/api/auth/yo').set(bearer(estudiante));
      await http().post('/api/auth/password').set(bearer(estudiante)).send({ passwordNueva: 'Nueva-clave-2026' }).expect(204);

      expect([...fake.cuentas.values()][0].password).toBe('Nueva-clave-2026');
      const me = await http().get('/api/auth/yo').set(bearer(estudiante)).expect(200);
      expect(me.body.debeCambiarPassword).toBe(false);
      await http().get('/api/tareas').set(bearer(estudiante)).expect(200);
    });

    it('rechaza contraseñas débiles, la provisional o el correo', async () => {
      const change = (passwordNueva: string) =>
        http().post('/api/auth/password').set(bearer(estudiante)).send({ passwordNueva });
      await change('corta').expect(400);
      await change('7777777sisINF').expect(400);
      await change('diego.mamani').expect(400);
      expect([...fake.cuentas.values()][0].password).toBe('7777777sisINF');
      const me = await http().get('/api/auth/yo').set(bearer(estudiante));
      expect(me.body.debeCambiarPassword).toBe(true);
    });
  });
});
