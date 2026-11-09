import { vi } from 'vitest';
import { readdir, rm } from 'node:fs/promises';
import { join } from 'node:path';
import type { INestApplication } from '@nestjs/common';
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
  lucia: token('d3', 'lucia@sistemas.edu.bo', true, 'Lucía Paredes'),
  raul: token('j1', 'raul@sistemas.edu.bo', true, 'Raúl Ticona'),
  sofia: token('j2', 'sofia@sistemas.edu.bo', true, 'Sofía Ninaja'),
};

const pdf = (extra = 'contenido') => Buffer.from(`%PDF-1.4\n${extra}\n%%EOF`);
const zip = () => Buffer.concat([Buffer.from([0x50, 0x4b, 0x03, 0x04]), Buffer.from('resto')]);

async function filesOnDisk(): Promise<number> {
  try {
    return (await readdir(process.env.UPLOADS_DIR!, { recursive: true })).filter((e) => /\.(pdf|docx|zip)$/.test(e)).length;
  } catch {
    return 0;
  }
}

describe('Informe final (e2e)', () => {
  let app: INestApplication;
  let db: DataSource;
  let http: Awaited<ReturnType<typeof createTestApp>>['http'];
  const ids: Record<string, string> = {};
  const thesis: Record<string, string> = {};

  beforeAll(async () => {
    ({ app, db, http } = await createTestApp());
  });

  beforeEach(async () => {
    await resetDatabase(db);
    for (const [name, t] of Object.entries(T)) {
      ids[name] = (await http().get('/api/auth/me').set(bearer(t))).body.id;
    }
    const role = (who: string, r: string) =>
      http().patch(`/api/users/${ids[who]}`).set(bearer(T.admin)).send({ role: r }).expect(200);
    for (const d of ['carla', 'hernan', 'lucia']) await role(d, 'docente');
    for (const j of ['raul', 'sofia']) await role(j, 'jurado');

    const mk = async (student: string, tutor: string) =>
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
    thesis.diego = await mk('diego', 'carla');
    thesis.mariana = await mk('mariana', 'hernan');
    await setStatus(thesis.diego, 'en_desarrollo');
  });

  afterAll(async () => {
    await resetDatabase(db);
    await app.close();
  });

  const setStatus = (id: string, status: string) =>
    http().patch(`/api/theses/${id}`).set(bearer(T.admin)).send({ status }).expect(200);

  const upload = (who = T.diego, file: Buffer = pdf(), name = 'informe.pdf', comment?: string, id = thesis.diego) => {
    const req = http().post(`/api/theses/${id}/report`).set(bearer(who)).attach('file', file, name);
    return comment ? req.field('comment', comment) : req;
  };

  describe('subir versiones', () => {
    it('sube el informe: versión 1, luego 2, y la tesis muestra la última', async () => {
      const v1 = await upload(T.diego, pdf(), 'informe-v1.pdf', 'Primera versión').expect(201);
      expect(v1.body).toMatchObject({ version: 1, originalName: 'informe-v1.pdf', comment: 'Primera versión', mimeType: 'application/pdf' });
      const v2 = await upload(T.diego, pdf('v2'), 'Informe final ñ.pdf').expect(201);
      expect(v2.body).toMatchObject({ version: 2, originalName: 'Informe final ñ.pdf' });
      expect(await filesOnDisk()).toBe(2);

      const view = await http().get(`/api/theses/${thesis.diego}`).set(bearer(T.diego)).expect(200);
      expect(view.body.report).toMatchObject({ version: 2, originalName: 'Informe final ñ.pdf' });
      const other = await http().get(`/api/theses/${thesis.mariana}`).set(bearer(T.admin)).expect(200);
      expect(other.body.report).toBeNull();
    });

    it('acepta DOCX pero no ZIP', async () => {
      const docx = await upload(T.diego, zip(), 'informe.docx').expect(201);
      expect(docx.body.mimeType).toContain('wordprocessingml');
      await upload(T.diego, zip(), 'codigo.zip').expect(400);
    });

    it('rechaza archivos inválidos', async () => {
      await upload(T.diego, Buffer.from('MZ binario'), 'virus.exe').expect(400);
      await upload(T.diego, Buffer.from('no es pdf'), 'falso.pdf').expect(400);
      await upload(T.diego, Buffer.alloc(0), 'vacio.pdf').expect(400);
      await http().post(`/api/theses/${thesis.diego}/report`).set(bearer(T.diego)).expect(400);
      await upload(T.diego, Buffer.concat([pdf(), Buffer.alloc(1.2 * 1024 * 1024)])).expect(413);
      expect(await filesOnDisk()).toBe(0);
    });

    it('solo el estudiante dueño sube', async () => {
      await upload(T.mariana).expect(403);
      await upload(T.carla).expect(403);
      await upload(T.admin).expect(403);
      await upload(T.raul).expect(403);
      await upload(T.diego, pdf(), 'a.pdf', undefined, '0190a1b2-0000-7000-8000-000000000000').expect(404);
    });

    it('depende del estado de la tesis', async () => {
      await setStatus(thesis.diego, 'propuesta');
      await upload().expect(409);
      await setStatus(thesis.diego, 'tema_aprobado');
      await upload().expect(409);

      for (const ok of ['en_desarrollo', 'observada', 'en_revision']) {
        await setStatus(thesis.diego, ok);
        await upload().expect(201);
      }
      for (const locked of ['jurado', 'sustentacion', 'aprobada', 'desaprobada', 'archivada']) {
        await setStatus(thesis.diego, locked);
        await upload().expect(409);
      }
      expect(await filesOnDisk()).toBe(3);
    });

    it('dos subidas simultáneas toman versiones distintas, sin perder archivos', async () => {
      const [a, b] = await Promise.all([upload(T.diego, pdf('a')), upload(T.diego, pdf('b'))]);
      expect([a.status, b.status]).toEqual([201, 201]);
      expect([a.body.version, b.body.version].sort((x, y) => x - y)).toEqual([1, 2]);
      expect(await filesOnDisk()).toBe(2);
    });
  });

  describe('consultar y descargar', () => {
    let reportId: string;

    beforeEach(async () => {
      await upload(T.diego, pdf('viejo'), 'v1.pdf').expect(201);
      reportId = (await upload(T.diego, pdf('reciente'), 'v2.pdf').expect(201)).body.id;
    });

    const list = (who: string, id = thesis.diego) => http().get(`/api/theses/${id}/report`).set(bearer(who));
    const download = (who: string, rid = reportId, id = thesis.diego) =>
      http().get(`/api/theses/${id}/report/${rid}/file`).set(bearer(who)).buffer(true);

    it('el historial va de la versión más reciente a la más antigua', async () => {
      const res = await list(T.diego).expect(200);
      expect(res.body.map((r: { version: number }) => r.version)).toEqual([2, 1]);
    });

    it('lo ven el estudiante, sus tutores y el administrador; nadie más', async () => {
      for (const who of [T.diego, T.carla, T.admin]) await list(who).expect(200);
      await list(T.mariana).expect(403);
      await list(T.hernan).expect(403);
      await list(T.raul).expect(403);
    });

    it('un jurado designado puede ver y descargar el informe', async () => {
      await setStatus(thesis.diego, 'en_revision');
      await http()
        .put(`/api/theses/${thesis.diego}/jury`)
        .set(bearer(T.admin))
        .send({ presidentId: ids.raul, secretaryId: ids.sofia, vocalId: ids.lucia })
        .expect(200);

      for (const who of [T.raul, T.sofia, T.lucia]) {
        await list(who).expect(200);
        const res = await download(who).expect(200);
        expect(res.body.toString()).toBe(pdf('reciente').toString());
      }
      await list(T.hernan).expect(403);
    });

    it('descarga el contenido exacto con cabeceras seguras', async () => {
      for (const who of [T.diego, T.carla, T.admin]) {
        const res = await download(who).expect(200);
        expect(res.headers['content-type']).toContain('application/pdf');
        expect(res.headers['content-disposition']).toBe("attachment; filename*=UTF-8''v2.pdf");
        expect(res.headers['x-content-type-options']).toBe('nosniff');
        expect(res.body.toString()).toBe(pdf('reciente').toString());
      }
    });

    it('nadie ajeno descarga', async () => {
      await download(T.mariana).expect(403);
      await download(T.hernan).expect(403);
      await download(T.raul).expect(403);
    });

    it('404 si la versión no existe, es de otra tesis o falta el archivo', async () => {
      await download(T.diego, '0190a1b2-0000-7000-8000-000000000000').expect(404);
      await download(T.admin, reportId, thesis.mariana).expect(404);

      const [{ storage_key }] = await db.query<{ storage_key: string }[]>(
        `SELECT storage_key FROM thesis_reports WHERE id = $1`,
        [reportId],
      );
      await rm(join(process.env.UPLOADS_DIR!, storage_key));
      await download(T.diego).expect(404);
    });
  });
});
