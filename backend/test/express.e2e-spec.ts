import request from 'supertest';
import type { DataSource } from 'typeorm';
import { createApp } from '../src/app.js';
import { loadConfig } from '../src/config/env.js';
import { AccountProvisioner } from '../src/core/auth/account-provisioner.js';
import { TokenVerifier, type VerifiedToken } from '../src/core/auth/token-verifier.js';
import { UnauthorizedError } from '../src/core/http/errors.js';

class FakeVerifier extends TokenVerifier {
  async verify(token: string): Promise<VerifiedToken> {
    if (token === 'estudiante') {
      return { uid: 'u1', email: 'estudiante@sistemas.edu.bo', emailVerified: true };
    }
    if (token === 'admin') {
      return { uid: 'u2', email: 'admin@sistemas.edu.bo', emailVerified: true };
    }
    throw new UnauthorizedError('Token inválido o vencido');
  }
}

class FakeAccounts extends AccountProvisioner {
  async createAccount(): Promise<string> {
    return 'fb-1';
  }
  async setPassword(): Promise<void> {}
  async deleteAccount(): Promise<void> {}
}

/**
 * DataSource falso con repositorios en memoria mínimos: permite montar y recorrer
 * las rutas de la fase 2 sin PostgreSQL.
 */
let nextId = 1;
const queryBuilder = {
  where: () => queryBuilder,
  andWhere: () => queryBuilder,
  orWhere: () => queryBuilder,
  innerJoin: () => queryBuilder,
  innerJoinAndSelect: () => queryBuilder,
  leftJoinAndSelect: () => queryBuilder,
  leftJoin: () => queryBuilder,
  select: () => queryBuilder,
  addSelect: () => queryBuilder,
  groupBy: () => queryBuilder,
  orderBy: () => queryBuilder,
  addOrderBy: () => queryBuilder,
  skip: () => queryBuilder,
  take: () => queryBuilder,
  getCount: async () => 0,
  getMany: async () => [],
  getRawMany: async () => [],
  getManyAndCount: async () => [[], 0],
};
const repository = {
  findOne: async () => null,
  findOneBy: async () => null,
  create: (data: Record<string, unknown>) => ({
    id: `u-${nextId++}`,
    active: true,
    mustChangePassword: false,
    studentCode: null,
    area: null,
    lastAccessAt: null,
    createdAt: new Date(),
    ...data,
  }),
  save: async (user: unknown) => user,
  update: async () => ({ affected: 0 }),
  existsBy: async () => false,
  find: async () => [],
  findAndCount: async () => [[], 0],
  countBy: async () => 0,
  createQueryBuilder: () => queryBuilder,
};
// `manager` imita el EntityManager de TypeORM: los repositorios del backend lo usan con la entidad como primer argumento.
const manager = {
  ...repository,
  query: async () => [{ ok: 1 }],
  getRepository: () => repository,
};
const fakeDb = {
  query: async () => [{ ok: 1 }],
  getRepository: () => repository,
  manager,
} as unknown as DataSource;

describe('Express (fases 1 y 2)', () => {
  let app: import('express').Express;

  beforeAll(async () => {
    const config = loadConfig({
      ...process.env,
      NODE_ENV: 'test',
      BOOTSTRAP_ADMIN_EMAIL: 'admin@sistemas.edu.bo',
    });
    ({ app } = await createApp({
      config,
      db: fakeDb,
      verifier: new FakeVerifier(),
      accounts: new FakeAccounts(),
    }));
  });

  it('GET /api/health responde ok', async () => {
    const res = await request(app).get('/api/health').expect(200);
    expect(res.body).toMatchObject({ status: 'ok', service: 'siget-api', database: 'up' });
  });

  it('expone la documentación en /api/docs-json', async () => {
    await request(app).get('/api/docs-json').expect(200);
  });

  it('rechaza sin token con el formato de error de Nest', async () => {
    const res = await request(app).get('/api/auth/me').expect(401);
    expect(res.body).toMatchObject({ statusCode: 401, error: 'Unauthorized' });
  });

  it('responde 404 con el formato de error de Nest', async () => {
    const res = await request(app).get('/api/no-existe').expect(404);
    expect(res.body).toMatchObject({ statusCode: 404, error: 'Not Found' });
  });

  it('GET /api/auth/me devuelve el perfil', async () => {
    const res = await request(app)
      .get('/api/auth/me')
      .set('Authorization', 'Bearer estudiante')
      .expect(200);
    expect(res.body).toMatchObject({ email: 'estudiante@sistemas.edu.bo', role: 'universitario' });
  });

  it('GET /api/users exige el rol administrador', async () => {
    await request(app).get('/api/users').set('Authorization', 'Bearer estudiante').expect(403);
    const res = await request(app).get('/api/users').set('Authorization', 'Bearer admin').expect(200);
    expect(res.body).toEqual([]);
  });

  it('GET /api/catalogs/lines y /periods son accesibles a cualquier autenticado', async () => {
    await request(app).get('/api/catalogs/lines').set('Authorization', 'Bearer estudiante').expect(200, []);
    await request(app).get('/api/catalogs/periods').set('Authorization', 'Bearer estudiante').expect(200, []);
  });

  it('POST /api/catalogs/lines exige el rol administrador', async () => {
    await request(app)
      .post('/api/catalogs/lines')
      .set('Authorization', 'Bearer estudiante')
      .send({ nombre: 'Línea X' })
      .expect(403);
  });

  it('GET /api/notifications devuelve el formato paginado', async () => {
    const res = await request(app)
      .get('/api/notifications')
      .set('Authorization', 'Bearer estudiante')
      .expect(200);
    expect(res.body).toMatchObject({ data: [], total: 0, unread: 0, page: 1, limit: 20 });
  });

  it('GET /api/theses devuelve el formato paginado', async () => {
    const res = await request(app)
      .get('/api/theses')
      .set('Authorization', 'Bearer estudiante')
      .expect(200);
    expect(res.body).toMatchObject({ data: [], total: 0, page: 1, limit: 20 });
  });

  it('GET /api/theses/mine va antes de /:id y responde 404 sin tesis', async () => {
    await request(app).get('/api/theses/mine').set('Authorization', 'Bearer estudiante').expect(404);
  });

  it('GET /api/theses/:id valida el UUID', async () => {
    await request(app).get('/api/theses/no-es-uuid').set('Authorization', 'Bearer estudiante').expect(400);
  });

  it('POST /api/theses exige el rol administrador', async () => {
    await request(app).post('/api/theses').set('Authorization', 'Bearer estudiante').send({}).expect(403);
  });

  it('GET /api/advisors/load exige el rol administrador', async () => {
    await request(app).get('/api/advisors/load').set('Authorization', 'Bearer estudiante').expect(403);
    const res = await request(app).get('/api/advisors/load').set('Authorization', 'Bearer admin').expect(200);
    expect(res.body.datos).toEqual([]);
    expect(typeof res.body.capacidad).toBe('number');
  });

  it('GET /api/assignments exige rol docente o administrador', async () => {
    await request(app).get('/api/assignments').set('Authorization', 'Bearer estudiante').expect(403);
    const res = await request(app).get('/api/assignments').set('Authorization', 'Bearer admin').expect(200);
    expect(res.body).toMatchObject({ data: [], total: 0, page: 1, limit: 20 });
  });

  it('POST /api/assignments valida el cuerpo', async () => {
    await request(app).post('/api/assignments').set('Authorization', 'Bearer admin').send({}).expect(400);
  });

  it('GET /api/tasks devuelve el formato paginado', async () => {
    const res = await request(app).get('/api/tasks').set('Authorization', 'Bearer estudiante').expect(200);
    expect(res.body).toMatchObject({ data: [], total: 0, page: 1, limit: 20 });
  });

  it('GET /api/tasks/:id valida el UUID', async () => {
    await request(app).get('/api/tasks/no-es-uuid').set('Authorization', 'Bearer estudiante').expect(400);
  });

  it('POST /api/tasks/:id/review exige rol docente o administrador', async () => {
    await request(app)
      .post('/api/tasks/00000000-0000-4000-8000-000000000000/review')
      .set('Authorization', 'Bearer estudiante')
      .send({ decision: 'aprobado' })
      .expect(403);
  });

  it('GET /api/observations devuelve el formato paginado', async () => {
    const res = await request(app).get('/api/observations').set('Authorization', 'Bearer estudiante').expect(200);
    expect(res.body).toMatchObject({ data: [], total: 0, page: 1, limit: 20 });
  });

  it('POST /api/observations/:id/resolve valida el UUID', async () => {
    await request(app)
      .post('/api/observations/no-es-uuid/resolve')
      .set('Authorization', 'Bearer estudiante')
      .expect(400);
  });

  it('GET /api/defenses devuelve el formato paginado', async () => {
    const res = await request(app).get('/api/defenses').set('Authorization', 'Bearer estudiante').expect(200);
    expect(res.body).toMatchObject({ data: [], total: 0, page: 1, limit: 20 });
  });

  it('POST /api/defenses exige el rol administrador', async () => {
    await request(app).post('/api/defenses').set('Authorization', 'Bearer estudiante').send({}).expect(403);
  });

  it('GET /api/defenses/:id valida el UUID', async () => {
    await request(app).get('/api/defenses/no-es-uuid').set('Authorization', 'Bearer estudiante').expect(400);
  });

  it('POST /api/imports/students exige el rol administrador y valida el cuerpo', async () => {
    await request(app)
      .post('/api/imports/students')
      .set('Authorization', 'Bearer estudiante')
      .send({})
      .expect(403);
    await request(app).post('/api/imports/students').set('Authorization', 'Bearer admin').send({}).expect(400);
  });

  it('GET /api/theses/:id/report valida el UUID y responde 404 sin tesis', async () => {
    await request(app)
      .get('/api/theses/no-es-uuid/report')
      .set('Authorization', 'Bearer estudiante')
      .expect(400);
    await request(app)
      .get('/api/theses/00000000-0000-4000-8000-000000000000/report')
      .set('Authorization', 'Bearer estudiante')
      .expect(404);
  });

  it('GET /api/audit exige el rol administrador', async () => {
    await request(app).get('/api/audit').set('Authorization', 'Bearer estudiante').expect(403);
    const res = await request(app).get('/api/audit').set('Authorization', 'Bearer admin').expect(200);
    expect(res.body).toMatchObject({ items: [], total: 0, page: 1, limit: 50 });
  });

  it('GET /api/theses/:id/history valida el UUID y responde 404 sin tesis', async () => {
    await request(app)
      .get('/api/theses/no-es-uuid/history')
      .set('Authorization', 'Bearer estudiante')
      .expect(400);
    await request(app)
      .get('/api/theses/00000000-0000-4000-8000-000000000000/history')
      .set('Authorization', 'Bearer estudiante')
      .expect(404);
  });

  it('GET /api/rubric está disponible para cualquier autenticado', async () => {
    const res = await request(app).get('/api/rubric').set('Authorization', 'Bearer estudiante').expect(200);
    expect(res.body).toMatchObject({ maxScore: 20, passingScore: 11 });
    expect(Array.isArray(res.body.criteria)).toBe(true);
  });

  it('GET /api/evaluations/mine exige rol jurado o docente', async () => {
    await request(app).get('/api/evaluations/mine').set('Authorization', 'Bearer estudiante').expect(403);
  });

  it('las rutas de evaluación de una tesis exigen rol jurado o docente', async () => {
    await request(app)
      .get('/api/theses/00000000-0000-4000-8000-000000000000/evaluation')
      .set('Authorization', 'Bearer estudiante')
      .expect(403);
    await request(app)
      .put('/api/theses/00000000-0000-4000-8000-000000000000/evaluation/scores')
      .set('Authorization', 'Bearer estudiante')
      .send({ scores: { c1: 15 } })
      .expect(403);
  });

  it('GET /api/theses/:id/evaluations valida el UUID y responde 404 sin tesis', async () => {
    await request(app)
      .get('/api/theses/no-es-uuid/evaluations')
      .set('Authorization', 'Bearer estudiante')
      .expect(400);
    await request(app)
      .get('/api/theses/00000000-0000-4000-8000-000000000000/evaluations')
      .set('Authorization', 'Bearer estudiante')
      .expect(404);
  });

  it('GET /api/schedule devuelve el formato del cronograma', async () => {
    const res = await request(app).get('/api/schedule').set('Authorization', 'Bearer estudiante').expect(200);
    expect(res.body).toMatchObject({ data: [] });
    expect(typeof res.body.from).toBe('string');
    expect(typeof res.body.to).toBe('string');
  });

  it('POST /api/events exige rol docente o administrador y valida el cuerpo', async () => {
    await request(app).post('/api/events').set('Authorization', 'Bearer estudiante').send({}).expect(403);
    await request(app).post('/api/events').set('Authorization', 'Bearer admin').send({}).expect(400);
  });

  it('DELETE /api/events/:id exige rol docente o administrador', async () => {
    await request(app)
      .delete('/api/events/00000000-0000-4000-8000-000000000000')
      .set('Authorization', 'Bearer estudiante')
      .expect(403);
  });
});
