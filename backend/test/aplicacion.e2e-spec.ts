import request from 'supertest';
import type { DataSource } from 'typeorm';
import { crearApp } from '../src/app.js';
import { cargarConfig } from '../src/config/entorno.js';
import { AprovisionadorCuentas } from '../src/core/autenticacion/aprovisionador-cuentas.js';
import { VerificadorToken, type TokenVerificado } from '../src/core/autenticacion/verificador-token.js';
import { ErrorNoAutenticado } from '../src/core/http/errores.js';

class VerificadorFalso extends VerificadorToken {
  async verificar(token: string): Promise<TokenVerificado> {
    if (token === 'estudiante') {
      return { uid: 'u1', correo: 'estudiante@sistemas.edu.bo', correoVerificado: true };
    }
    if (token === 'admin') {
      return { uid: 'u2', correo: 'admin@sistemas.edu.bo', correoVerificado: true };
    }
    throw new ErrorNoAutenticado('Token inválido o vencido');
  }
}

class AprovisionadorFalso extends AprovisionadorCuentas {
  async crearCuenta(): Promise<string> {
    return 'fb-1';
  }
  async fijarPassword(): Promise<void> {}
  async eliminarCuenta(): Promise<void> {}
}

/**
 * DataSource falso con repositorios en memoria mínimos: permite montar y recorrer
 * las rutas de la fase 2 sin PostgreSQL.
 */
let siguienteId = 1;
const constructorConsultas = {
  where: () => constructorConsultas,
  andWhere: () => constructorConsultas,
  orWhere: () => constructorConsultas,
  innerJoin: () => constructorConsultas,
  innerJoinAndSelect: () => constructorConsultas,
  leftJoinAndSelect: () => constructorConsultas,
  leftJoin: () => constructorConsultas,
  select: () => constructorConsultas,
  addSelect: () => constructorConsultas,
  groupBy: () => constructorConsultas,
  orderBy: () => constructorConsultas,
  addOrderBy: () => constructorConsultas,
  skip: () => constructorConsultas,
  take: () => constructorConsultas,
  getCount: async () => 0,
  getMany: async () => [],
  getRawMany: async () => [],
  getManyAndCount: async () => [[], 0],
};
const repositorio = {
  findOne: async () => null,
  findOneBy: async () => null,
  create: (data: Record<string, unknown>) => ({
    id: `u-${siguienteId++}`,
    activo: true,
    debeCambiarPassword: false,
    codigoEstudiante: null,
    area: null,
    ultimoAccesoEn: null,
    creadoEn: new Date(),
    ...data,
  }),
  save: async (user: unknown) => user,
  update: async () => ({ affected: 0 }),
  existsBy: async () => false,
  find: async () => [],
  findAndCount: async () => [[], 0],
  countBy: async () => 0,
  createQueryBuilder: () => constructorConsultas,
};
// `gestor` imita el EntityManager de TypeORM: los repositorios del backend lo usan con la entidad como primer argumento.
const gestor = {
  ...repositorio,
  query: async () => [{ ok: 1 }],
  getRepository: () => repositorio,
};
const baseDatosFalsa = {
  query: async () => [{ ok: 1 }],
  getRepository: () => repositorio,
  manager: gestor,
} as unknown as DataSource;

describe('Express (humo, sin PostgreSQL)', () => {
  let app: import('express').Express;

  beforeAll(async () => {
    const config = cargarConfig({
      ...process.env,
      NODE_ENV: 'test',
      BOOTSTRAP_ADMIN_EMAIL: 'admin@sistemas.edu.bo',
    });
    ({ app } = await crearApp({
      config,
      db: baseDatosFalsa,
      verificador: new VerificadorFalso(),
      cuentas: new AprovisionadorFalso(),
    }));
  });

  it('GET /api/salud responde ok', async () => {
    const res = await request(app).get('/api/salud').expect(200);
    expect(res.body).toMatchObject({ estado: 'ok', servicio: 'siget-api', baseDatos: 'activa' });
  });

  it('expone la documentación en /api/docs-json', async () => {
    await request(app).get('/api/docs-json').expect(200);
  });

  it('rechaza sin token con el formato de error de la API', async () => {
    const res = await request(app).get('/api/auth/yo').expect(401);
    expect(res.body).toMatchObject({ codigoEstado: 401, error: 'No autenticado' });
  });

  it('responde 404 con el formato de error de la API', async () => {
    const res = await request(app).get('/api/no-existe').expect(404);
    expect(res.body).toMatchObject({ codigoEstado: 404, error: 'No encontrado' });
  });

  it('GET /api/auth/yo devuelve el perfil', async () => {
    const res = await request(app)
      .get('/api/auth/yo')
      .set('Authorization', 'Bearer estudiante')
      .expect(200);
    expect(res.body).toMatchObject({ correo: 'estudiante@sistemas.edu.bo', rol: 'universitario' });
  });

  it('GET /api/usuarios exige el rol administrador', async () => {
    await request(app).get('/api/usuarios').set('Authorization', 'Bearer estudiante').expect(403);
    const res = await request(app).get('/api/usuarios').set('Authorization', 'Bearer admin').expect(200);
    expect(res.body).toEqual([]);
  });

  it('GET /api/catalogos/lineas y /periods son accesibles a cualquier autenticado', async () => {
    await request(app).get('/api/catalogos/lineas').set('Authorization', 'Bearer estudiante').expect(200, []);
    await request(app).get('/api/catalogos/periodos').set('Authorization', 'Bearer estudiante').expect(200, []);
  });

  it('POST /api/catalogos/lineas exige el rol administrador', async () => {
    await request(app)
      .post('/api/catalogos/lineas')
      .set('Authorization', 'Bearer estudiante')
      .send({ nombre: 'Línea X' })
      .expect(403);
  });

  it('GET /api/notificaciones devuelve el formato paginado', async () => {
    const res = await request(app)
      .get('/api/notificaciones')
      .set('Authorization', 'Bearer estudiante')
      .expect(200);
    expect(res.body).toMatchObject({ datos: [], total: 0, noLeidas: 0, pagina: 1, limite: 20 });
  });

  it('GET /api/tesis devuelve el formato paginado', async () => {
    const res = await request(app)
      .get('/api/tesis')
      .set('Authorization', 'Bearer estudiante')
      .expect(200);
    expect(res.body).toMatchObject({ datos: [], total: 0, pagina: 1, limite: 20 });
  });

  it('GET /api/tesis/mia va antes de /:id y responde 404 sin tesis', async () => {
    await request(app).get('/api/tesis/mia').set('Authorization', 'Bearer estudiante').expect(404);
  });

  it('GET /api/tesis/:id valida el UUID', async () => {
    await request(app).get('/api/tesis/no-es-uuid').set('Authorization', 'Bearer estudiante').expect(400);
  });

  it('POST /api/tesis exige el rol administrador', async () => {
    await request(app).post('/api/tesis').set('Authorization', 'Bearer estudiante').send({}).expect(403);
  });

  it('GET /api/asesores/carga exige el rol administrador', async () => {
    await request(app).get('/api/asesores/carga').set('Authorization', 'Bearer estudiante').expect(403);
    const res = await request(app).get('/api/asesores/carga').set('Authorization', 'Bearer admin').expect(200);
    expect(res.body.datos).toEqual([]);
    expect(typeof res.body.capacidad).toBe('number');
  });

  it('GET /api/asignaciones exige rol docente o administrador', async () => {
    await request(app).get('/api/asignaciones').set('Authorization', 'Bearer estudiante').expect(403);
    const res = await request(app).get('/api/asignaciones').set('Authorization', 'Bearer admin').expect(200);
    expect(res.body).toMatchObject({ datos: [], total: 0, pagina: 1, limite: 20 });
  });

  it('POST /api/asignaciones valida el cuerpo', async () => {
    await request(app).post('/api/asignaciones').set('Authorization', 'Bearer admin').send({}).expect(400);
  });

  it('GET /api/tareas devuelve el formato paginado', async () => {
    const res = await request(app).get('/api/tareas').set('Authorization', 'Bearer estudiante').expect(200);
    expect(res.body).toMatchObject({ datos: [], total: 0, pagina: 1, limite: 20 });
  });

  it('GET /api/tareas/:id valida el UUID', async () => {
    await request(app).get('/api/tareas/no-es-uuid').set('Authorization', 'Bearer estudiante').expect(400);
  });

  it('POST /api/tesis/avances/:id/revision exige rol docente o administrador', async () => {
    await request(app)
      .post('/api/tesis/avances/00000000-0000-4000-8000-000000000000/revision')
      .set('Authorization', 'Bearer estudiante')
      .send({ decision: 'revisado' })
      .expect(403);
  });

  it('POST /api/tesis/mia y /:id/topic-decision exigen el rol correcto', async () => {
    await request(app)
      .post('/api/tesis/mia')
      .set('Authorization', 'Bearer admin')
      .send({})
      .expect(403);
    await request(app)
      .post('/api/tesis/00000000-0000-4000-8000-000000000000/dictamen-tema')
      .set('Authorization', 'Bearer estudiante')
      .send({ decision: 'aprobado' })
      .expect(403);
  });

  it('GET /api/defensas devuelve el formato paginado', async () => {
    const res = await request(app).get('/api/defensas').set('Authorization', 'Bearer estudiante').expect(200);
    expect(res.body).toMatchObject({ datos: [], total: 0, pagina: 1, limite: 20 });
  });

  it('POST /api/defensas exige el rol administrador', async () => {
    await request(app).post('/api/defensas').set('Authorization', 'Bearer estudiante').send({}).expect(403);
  });

  it('GET /api/defensas/:id valida el UUID', async () => {
    await request(app).get('/api/defensas/no-es-uuid').set('Authorization', 'Bearer estudiante').expect(400);
  });

  it('POST /api/importaciones/estudiantes exige el rol administrador y valida el cuerpo', async () => {
    await request(app)
      .post('/api/importaciones/estudiantes')
      .set('Authorization', 'Bearer estudiante')
      .send({})
      .expect(403);
    await request(app).post('/api/importaciones/estudiantes').set('Authorization', 'Bearer admin').send({}).expect(400);
  });

  it('GET /api/auditoria exige el rol administrador', async () => {
    await request(app).get('/api/auditoria').set('Authorization', 'Bearer estudiante').expect(403);
    const res = await request(app).get('/api/auditoria').set('Authorization', 'Bearer admin').expect(200);
    expect(res.body).toMatchObject({ elementos: [], total: 0, pagina: 1, limite: 50 });
  });

  it('GET /api/tesis/:id/historial valida el UUID y responde 404 sin tesis', async () => {
    await request(app)
      .get('/api/tesis/no-es-uuid/historial')
      .set('Authorization', 'Bearer estudiante')
      .expect(400);
    await request(app)
      .get('/api/tesis/00000000-0000-4000-8000-000000000000/historial')
      .set('Authorization', 'Bearer estudiante')
      .expect(404);
  });

  it('el informe final y la rúbrica ya no existen', async () => {
    await request(app).get('/api/rubrica').set('Authorization', 'Bearer estudiante').expect(404);
    await request(app).get('/api/evaluations/mia').set('Authorization', 'Bearer estudiante').expect(404);
    await request(app)
      .get('/api/tesis/00000000-0000-4000-8000-000000000000/report')
      .set('Authorization', 'Bearer estudiante')
      .expect(404);
  });

  it('GET /api/cronograma devuelve el formato del cronograma', async () => {
    const res = await request(app).get('/api/cronograma').set('Authorization', 'Bearer estudiante').expect(200);
    expect(res.body).toMatchObject({ datos: [] });
    expect(typeof res.body.desde).toBe('string');
    expect(typeof res.body.hasta).toBe('string');
  });

  it('POST /api/eventos exige rol docente o administrador y valida el cuerpo', async () => {
    await request(app).post('/api/eventos').set('Authorization', 'Bearer estudiante').send({}).expect(403);
    await request(app).post('/api/eventos').set('Authorization', 'Bearer admin').send({}).expect(400);
  });

  it('DELETE /api/eventos/:id exige rol docente o administrador', async () => {
    await request(app)
      .delete('/api/eventos/00000000-0000-4000-8000-000000000000')
      .set('Authorization', 'Bearer estudiante')
      .expect(403);
  });
});
