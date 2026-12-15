import { vi } from 'vitest';
import { readdir, rm } from 'node:fs/promises';
import { join } from 'node:path';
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

const pdf = (extra = 'contenido') => Buffer.from(`%PDF-1.4\n${extra}\n%%EOF`);
const zip = () => Buffer.concat([Buffer.from([0x50, 0x4b, 0x03, 0x04]), Buffer.from('resto del zip')]);
const DOCX = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';

const days = (n: number) => new Date(Date.now() + n * 86_400_000).toISOString();

async function filesOnDisk(): Promise<number> {
  try {
    const entries = await readdir(process.env.UPLOADS_DIR!, { recursive: true });
    return entries.filter((e) => /\.(pdf|docx|zip)$/.test(e)).length;
  } catch {
    return 0;
  }
}

describe('Entregas, tareas y archivos (e2e)', () => {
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
    // Con el tema aprobado se abre el perfil, donde caen los avances de cada entrega.
    for (const id of Object.values(tesis)) {
      await http().patch(`/api/tesis/${id}`).set(bearer(T.admin)).send({ estado: 'tema_aprobado' }).expect(200);
    }
  });

  afterAll(async () => {
    await reiniciarBaseDatos(db);
    await app.close();
  });

  const createAssignment = (who = T.carla, over: Record<string, unknown> = {}) =>
    http()
      .post('/api/asignaciones')
      .set(bearer(who))
      .send({ titulo: 'Capítulo I · Marco teórico', descripcion: 'Antecedentes y bases', venceEn: days(5), tesisIds: [tesis.diego], ...over });

  /** Crea una entrega para Diego y devuelve el id de su tarea. */
  async function diegoTask(over: Record<string, unknown> = {}) {
    const res = await createAssignment(T.carla, over).expect(201);
    return { assignmentId: res.body.id as string, tareaId: res.body.tasks[0].id as string };
  }

  /** El estudiante responde a la entrega programada con un avance de su perfil. */
  const submit = (tareaId: string, who = T.diego, file: Buffer = pdf(), nombre = 'avance.pdf', comentario?: string) => {
    const req = http()
      .post(`/api/tesis/${tesis.diego}/documentos/perfil/avances`)
      .set(bearer(who))
      .attach('file', file, nombre)
      .field('tareaId', tareaId);
    return comentario ? req.field('comentario', comentario) : req;
  };

  /** El tutor cierra su revisión del avance. */
  const review = (avanceId: string, decision: 'revisado' | 'observado', comentario?: string, who = T.carla) =>
    http().post(`/api/tesis/avances/${avanceId}/revision`).set(bearer(who)).send({ decision, comentario });

  describe('crear entregas (docente)', () => {
    it('crea la entrega y una tarea pendiente por estudiante', async () => {
      const res = await createAssignment().expect(201);
      expect(res.body).toMatchObject({ titulo: 'Capítulo I · Marco teórico', estadisticas: { total: 1, entregadas: 0, aprobadas: 0 } });
      expect(res.body.creadoPor.nombre).toBe('Carla Meneses');
      expect(res.body.tasks).toHaveLength(1);
      expect(res.body.tasks[0]).toMatchObject({ estado: 'pendiente', estudiante: { nombre: 'Diego Mamani Peralta' } });
    });

    it('un docente solo asigna a estudiantes que tutora', async () => {
      await createAssignment(T.carla, { tesisIds: [tesis.mariana] }).expect(403);
      await createAssignment(T.carla, { tesisIds: [tesis.diego, tesis.mariana] }).expect(403);
      await createAssignment(T.admin, { tesisIds: [tesis.diego, tesis.mariana] }).expect(201);
    });

    it('los estudiantes y el jurado no crean entregas', async () => {
      await createAssignment(T.diego).expect(403);
      await createAssignment(T.raul).expect(403);
    });

    it('valida los datos', async () => {
      await createAssignment(T.carla, { titulo: 'ab' }).expect(400);
      await createAssignment(T.carla, { venceEn: 'mañana' }).expect(400);
      await createAssignment(T.carla, { tesisIds: [] }).expect(400);
      await createAssignment(T.carla, { tesisIds: [tesis.diego, tesis.diego] }).expect(400);
      await createAssignment(T.carla, { tesisIds: ['x'] }).expect(400);
      await createAssignment(T.carla, { tesisIds: ['0190a1b2-0000-7000-8000-000000000000'] }).expect(400);
    });
  });

  describe('consultar y editar entregas', () => {
    it('cada docente ve solo las suyas; el administrador, todas', async () => {
      await createAssignment(T.carla).expect(201);
      await createAssignment(T.hernan, { tesisIds: [tesis.mariana] }).expect(201);

      expect((await http().get('/api/asignaciones').set(bearer(T.carla))).body.total).toBe(1);
      expect((await http().get('/api/asignaciones').set(bearer(T.hernan))).body.total).toBe(1);
      expect((await http().get('/api/asignaciones').set(bearer(T.admin))).body.total).toBe(2);
      await http().get('/api/asignaciones').set(bearer(T.diego)).expect(403);
    });

    it('otro docente no accede al detalle', async () => {
      const { assignmentId } = await diegoTask();
      await http().get(`/api/asignaciones/${assignmentId}`).set(bearer(T.carla)).expect(200);
      await http().get(`/api/asignaciones/${assignmentId}`).set(bearer(T.hernan)).expect(403);
      await http().get('/api/asignaciones/0190a1b2-0000-7000-8000-000000000000').set(bearer(T.carla)).expect(404);
    });

    it('edita título y fecha, y la tarea del estudiante lo refleja', async () => {
      const { assignmentId, tareaId } = await diegoTask();
      await http()
        .patch(`/api/asignaciones/${assignmentId}`)
        .set(bearer(T.carla))
        .send({ titulo: 'Capítulo I (corregido)', venceEn: days(9) })
        .expect(200);

      const task = await http().get(`/api/tareas/${tareaId}`).set(bearer(T.diego)).expect(200);
      expect(task.body.asignacion.titulo).toBe('Capítulo I (corregido)');
    });

    it('agrega y quita estudiantes; no quita a quien ya subió archivos', async () => {
      await db.query(`INSERT INTO tesis_tutores (id, tesis_id, tutor_id, rol) VALUES (gen_random_uuid(), $1, $2, 'coasesor')`, [
        tesis.mariana,
        ids.carla,
      ]);
      const { assignmentId, tareaId } = await diegoTask();
      const patch = (tesisIds: string[]) =>
        http().patch(`/api/asignaciones/${assignmentId}`).set(bearer(T.carla)).send({ tesisIds });

      const added = await patch([tesis.diego, tesis.mariana]).expect(200);
      expect(added.body.estadisticas.total).toBe(2);
      expect((await patch([tesis.diego]).expect(200)).body.estadisticas.total).toBe(1);

      await submit(tareaId).expect(201);
      await patch([tesis.mariana]).expect(409);
    });

    it('al editar no se puede asignar a un estudiante ajeno', async () => {
      const { assignmentId } = await diegoTask();
      await http()
        .patch(`/api/asignaciones/${assignmentId}`)
        .set(bearer(T.carla))
        .send({ tesisIds: [tesis.diego, tesis.mariana] })
        .expect(403);
    });

    it('eliminar borra las tareas pero conserva los avances ya subidos', async () => {
      const { assignmentId, tareaId } = await diegoTask();
      await submit(tareaId).expect(201);
      expect(await filesOnDisk()).toBe(1);

      await http().delete(`/api/asignaciones/${assignmentId}`).set(bearer(T.hernan)).expect(403);
      await http().delete(`/api/asignaciones/${assignmentId}`).set(bearer(T.carla)).expect(204);

      // El avance pertenece al perfil del estudiante: sigue ahí, ya sin entrega asociada.
      expect(await filesOnDisk()).toBe(1);
      await http().get(`/api/tareas/${tareaId}`).set(bearer(T.admin)).expect(404);
      expect(await db.query('SELECT tarea_id FROM "avances_documento"')).toEqual([{ tarea_id: null }]);
    });
  });

  describe('tareas del estudiante', () => {
    it('cada quien ve las tareas que le corresponden', async () => {
      await diegoTask();
      await createAssignment(T.hernan, { tesisIds: [tesis.mariana], titulo: 'Plan de tesis' }).expect(201);

      const list = async (who: string, qs = '') => (await http().get(`/api/tareas${qs}`).set(bearer(who)).expect(200)).body;
      expect((await list(T.diego)).total).toBe(1);
      expect((await list(T.mariana)).total).toBe(1);
      expect((await list(T.carla)).datos[0].asignacion.titulo).toBe('Capítulo I · Marco teórico');
      expect((await list(T.hernan)).total).toBe(1);
      expect((await list(T.admin)).total).toBe(2);
      expect((await list(T.raul)).total).toBe(0);
    });

    it('filtra por estado, tesis y tutor, y pagina', async () => {
      await diegoTask();
      await diegoTask({ titulo: 'Resumen ejecutivo' });
      const q = (qs: string) => http().get(`/api/tareas?${qs}`).set(bearer(T.admin));

      expect((await q('estado=pendiente')).body.total).toBe(2);
      expect((await q('estado=aprobado')).body.total).toBe(0);
      expect((await q(`tesisId=${tesis.mariana}`)).body.total).toBe(0);
      expect((await q(`creadoPor=${ids.carla}`)).body.total).toBe(2);
      expect((await q(`creadoPor=${ids.hernan}`)).body.total).toBe(0);

      const pagina = await q('limite=1&pagina=2');
      expect(pagina.body).toMatchObject({ total: 2, pagina: 2, limite: 1 });
      expect(pagina.body.datos).toHaveLength(1);
      await q('limite=1000').then((r) => expect(r.status).toBe(400));
      await q('creadoPor=no-uuid').then((r) => expect(r.status).toBe(400));
    });

    it('marca vencidas las pendientes con fecha pasada', async () => {
      const { tareaId } = await diegoTask({ venceEn: days(-2) });
      const res = await http().get(`/api/tareas/${tareaId}`).set(bearer(T.diego)).expect(200);
      expect(res.body.vencida).toBe(true);
    });

    it('el detalle solo lo ve quien corresponde', async () => {
      const { tareaId } = await diegoTask();
      await http().get(`/api/tareas/${tareaId}`).set(bearer(T.diego)).expect(200);
      await http().get(`/api/tareas/${tareaId}`).set(bearer(T.carla)).expect(200);
      await http().get(`/api/tareas/${tareaId}`).set(bearer(T.admin)).expect(200);
      await http().get(`/api/tareas/${tareaId}`).set(bearer(T.mariana)).expect(403);
      await http().get(`/api/tareas/${tareaId}`).set(bearer(T.hernan)).expect(403);
      await http().get(`/api/tareas/${tareaId}`).set(bearer(T.raul)).expect(403);
    });
  });

  describe('subir avances', () => {
    it('sube un PDF: versión 1, entrega en revisión, archivo en disco', async () => {
      const { tareaId } = await diegoTask();
      const res = await submit(tareaId, T.diego, pdf(), 'avance.pdf', 'Primera versión').expect(201);
      expect(res.body).toMatchObject({
        version: 1,
        nombreOriginal: 'avance.pdf',
        tipoMime: 'application/pdf',
        comentario: 'Primera versión',
        origen: 'programada',
        tareaId,
        estadoRevision: 'pendiente',
      });
      expect(await filesOnDisk()).toBe(1);

      const task = await http().get(`/api/tareas/${tareaId}`).set(bearer(T.diego));
      expect(task.body.estado).toBe('entregado');
      expect(task.body.ultimoAvance).toMatchObject({ version: 1, etapa: 'perfil', tardia: false });
    });

    it('un avance libre no necesita una entrega programada', async () => {
      const res = await http()
        .post(`/api/tesis/${tesis.diego}/documentos/perfil/avances`)
        .set(bearer(T.diego))
        .attach('file', pdf(), 'libre.pdf')
        .expect(201);
      expect(res.body).toMatchObject({ origen: 'libre', tareaId: null });
    });

    it('acepta DOCX y conserva nombres con tildes y ñ', async () => {
      const a = await diegoTask();
      const docx = await submit(a.tareaId, T.diego, zip(), 'Informe final ñandú.docx').expect(201);
      expect(docx.body.nombreOriginal).toBe('Informe final ñandú.docx');
      expect(docx.body.tipoMime).toBe(DOCX);
    });

    it('rechaza tipos no permitidos y contenido que no coincide con la extensión', async () => {
      const { tareaId } = await diegoTask();
      await submit(tareaId, T.diego, Buffer.from('MZ binario'), 'virus.exe').expect(400);
      await submit(tareaId, T.diego, Buffer.from('esto no es un pdf'), 'falso.pdf').expect(400);
      await submit(tareaId, T.diego, Buffer.alloc(0), 'vacio.pdf').expect(400);
      await submit(tareaId, T.diego, zip(), 'codigo.zip').expect(400);
      await http().post(`/api/tesis/${tesis.diego}/documentos/perfil/avances`).set(bearer(T.diego)).expect(400);
      expect(await filesOnDisk()).toBe(0);
    });

    it('rechaza archivos que superan el límite', async () => {
      const { tareaId } = await diegoTask();
      await submit(tareaId, T.diego, Buffer.concat([pdf(), Buffer.alloc(1.2 * 1024 * 1024)])).expect(413);
      expect(await filesOnDisk()).toBe(0);
    });

    it('solo el estudiante dueño sube, y la entrega debe ser suya', async () => {
      const { tareaId } = await diegoTask();
      await submit(tareaId, T.mariana).expect(403);
      await submit(tareaId, T.carla).expect(403);
      await submit(tareaId, T.admin).expect(403);
      await submit('0190a1b2-0000-7000-8000-000000000000').expect(400);
      expect(await filesOnDisk()).toBe(0);
    });

    it('no admite otro avance sobre la misma entrega mientras está en revisión', async () => {
      const { tareaId } = await diegoTask();
      await submit(tareaId).expect(201);
      await submit(tareaId).expect(409);
      expect(await filesOnDisk()).toBe(1);
    });

    it('el tutor observa: se puede corregir (versión 2); al revisarlo queda aprobada y se bloquea', async () => {
      const { tareaId } = await diegoTask();
      const v1 = await submit(tareaId).expect(201);

      // Solo los tutores de la tesis revisan.
      await review(v1.body.id, 'observado', 'Falta la metodología', T.hernan).expect(403);
      await review(v1.body.id, 'observado').expect(400);
      await review(v1.body.id, 'observado', 'Falta la metodología').expect(200);
      expect((await http().get(`/api/tareas/${tareaId}`).set(bearer(T.diego))).body.estado).toBe('observado');

      const v2 = await submit(tareaId, T.diego, pdf('corregido'), 'avance-v2.pdf').expect(201);
      expect(v2.body.version).toBe(2);
      expect((await http().get(`/api/tareas/${tareaId}`).set(bearer(T.diego))).body.estado).toBe('entregado');

      // La observación general de la v1 sigue abierta, pero la v2 está limpia: se da por revisada.
      const revisado = await review(v2.body.id, 'revisado').expect(200);
      expect(revisado.body).toMatchObject({ estadoRevision: 'revisado' });
      expect((await http().get(`/api/tareas/${tareaId}`).set(bearer(T.diego))).body.estado).toBe('aprobado');

      await submit(tareaId).expect(409);
      expect(await filesOnDisk()).toBe(2);
    });

    it('marca como tardío el avance posterior a la fecha límite', async () => {
      const { tareaId } = await diegoTask({ venceEn: days(-1) });
      await submit(tareaId).expect(201);
      const task = await http().get(`/api/tareas/${tareaId}`).set(bearer(T.diego));
      expect(task.body.ultimoAvance.tardia).toBe(true);
    });

    it('dos subidas simultáneas: una entra y la otra recibe 409, sin archivos huérfanos', async () => {
      const { tareaId } = await diegoTask();
      const [a, b] = await Promise.all([submit(tareaId), submit(tareaId)]);
      expect([a.status, b.status].sort((x, y) => x - y)).toEqual([201, 409]);
      expect(await filesOnDisk()).toBe(1);
      expect(await db.query('SELECT count(*)::int AS n FROM "avances_documento"')).toEqual([{ n: 1 }]);
    });
  });

  describe('descargar archivos', () => {
    let tareaId: string;
    let avanceId: string;

    beforeEach(async () => {
      ({ tareaId } = await diegoTask());
      avanceId = (await submit(tareaId, T.diego, pdf('mi contenido'), 'Informe ñ.pdf').expect(201)).body.id;
    });

    const download = (who: string, advance = avanceId) =>
      http().get(`/api/tesis/avances/${advance}/archivo`).set(bearer(who)).buffer(true);

    it('el estudiante, su tutor y coordinación descargan el contenido exacto', async () => {
      for (const who of [T.diego, T.carla, T.admin]) {
        const res = await download(who).expect(200);
        expect(res.headers['content-type']).toContain('application/pdf');
        expect(res.headers['content-disposition']).toBe("attachment; filename*=UTF-8''Informe%20%C3%B1.pdf");
        expect(res.headers['x-content-type-options']).toBe('nosniff');
        expect(res.body.toString()).toBe(pdf('mi contenido').toString());
      }
    });

    it('nadie más puede descargar', async () => {
      await download(T.mariana).expect(403);
      await download(T.hernan).expect(403);
      await download(T.raul).expect(403);
    });

    it('404 si el archivo no existe o ya no está en disco', async () => {
      await download(T.diego, '0190a1b2-0000-7000-8000-000000000000').expect(404);
      const [{ clave_almacenamiento }] = await db.query<{ clave_almacenamiento: string }[]>(`SELECT clave_almacenamiento FROM avances_documento`);
      await rm(join(process.env.UPLOADS_DIR!, clave_almacenamiento));
      await download(T.diego).expect(404);
    });
  });

  describe('material de ayuda', () => {
    const png = () => Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47]), Buffer.from('resto de la imagen')]);

    const addMaterial = (assignmentId: string, who = T.carla, file: Buffer = pdf('guía'), nombre = 'guia.pdf') =>
      http().post(`/api/asignaciones/${assignmentId}/materiales`).set(bearer(who)).attach('file', file, nombre);

    it('el docente adjunta un documento y una imagen, y el estudiante los ve en su tarea', async () => {
      const { assignmentId, tareaId } = await diegoTask();

      const doc = await addMaterial(assignmentId).expect(201);
      expect(doc.body).toMatchObject({ nombreOriginal: 'guia.pdf', tipo: 'documento', tipoMime: 'application/pdf' });
      const img = await addMaterial(assignmentId, T.carla, png(), 'esquema.png').expect(201);
      expect(img.body).toMatchObject({ nombreOriginal: 'esquema.png', tipo: 'imagen', tipoMime: 'image/png' });
      expect(doc.body).not.toHaveProperty('storageKey');

      const task = await http().get(`/api/tareas/${tareaId}`).set(bearer(T.diego)).expect(200);
      expect(task.body.asignacion.materiales.map((m: { nombreOriginal: string }) => m.nombreOriginal)).toEqual([
        'guia.pdf',
        'esquema.png',
      ]);
      const list = await http().get('/api/tareas').set(bearer(T.diego)).expect(200);
      expect(list.body.datos[0].asignacion.materiales).toHaveLength(2);
    });

    it('el estudiante descarga el material; las imágenes se sirven en línea', async () => {
      const { assignmentId, tareaId } = await diegoTask();
      const doc = (await addMaterial(assignmentId).expect(201)).body.id as string;
      const img = (await addMaterial(assignmentId, T.carla, png(), 'esquema.png').expect(201)).body.id as string;

      const d = await http().get(`/api/tareas/${tareaId}/materiales/${doc}/archivo`).set(bearer(T.diego)).expect(200);
      expect(d.headers['content-disposition']).toContain('attachment');
      const i = await http().get(`/api/tareas/${tareaId}/materiales/${img}/archivo`).set(bearer(T.diego)).expect(200);
      expect(i.headers['content-disposition']).toContain('inline');
      expect(i.headers['content-type']).toContain('image/png');
    });

    it('solo quien puede ver la tarea descarga el material', async () => {
      const { assignmentId, tareaId } = await diegoTask();
      const id = (await addMaterial(assignmentId).expect(201)).body.id as string;
      await http().get(`/api/tareas/${tareaId}/materiales/${id}/archivo`).set(bearer(T.mariana)).expect(403);
      await http().get(`/api/tareas/${tareaId}/materiales/${id}/archivo`).set(bearer(T.hernan)).expect(403);
      await http().get(`/api/tareas/${tareaId}/materiales/${id}/archivo`).set(bearer(T.carla)).expect(200);
    });

    it('solo el creador (o el administrador) gestiona el material', async () => {
      const { assignmentId } = await diegoTask();
      await addMaterial(assignmentId, T.diego).expect(403);
      await addMaterial(assignmentId, T.hernan).expect(403);
      await addMaterial(assignmentId, T.admin).expect(201);
    });

    it('rechaza tipos no permitidos y contenido falso', async () => {
      const { assignmentId } = await diegoTask();
      await addMaterial(assignmentId, T.carla, Buffer.from('MZ'), 'virus.exe').expect(400);
      await addMaterial(assignmentId, T.carla, Buffer.from('no es una imagen'), 'falsa.png').expect(400);
      await http().post(`/api/asignaciones/${assignmentId}/materiales`).set(bearer(T.carla)).expect(400);
    });

    it('limita la cantidad de archivos de ayuda por entrega', async () => {
      const { assignmentId } = await diegoTask();
      for (let n = 0; n < 10; n++) await addMaterial(assignmentId, T.carla, pdf(`n${n}`), `guia-${n}.pdf`).expect(201);
      await addMaterial(assignmentId).expect(409);
    });

    it('al quitar el material desaparece de la tarea y del disco', async () => {
      const { assignmentId, tareaId } = await diegoTask();
      const id = (await addMaterial(assignmentId).expect(201)).body.id as string;
      expect(await filesOnDisk()).toBe(1);

      await http().delete(`/api/asignaciones/${assignmentId}/materiales/${id}`).set(bearer(T.diego)).expect(403);
      await http().delete(`/api/asignaciones/${assignmentId}/materiales/${id}`).set(bearer(T.carla)).expect(204);
      await http().delete(`/api/asignaciones/${assignmentId}/materiales/${id}`).set(bearer(T.carla)).expect(404);

      const task = await http().get(`/api/tareas/${tareaId}`).set(bearer(T.diego)).expect(200);
      expect(task.body.asignacion.materiales).toEqual([]);
      expect(await filesOnDisk()).toBe(0);
    });

    it('eliminar la entrega borra también sus archivos de ayuda', async () => {
      const { assignmentId } = await diegoTask();
      await addMaterial(assignmentId).expect(201);
      await http().delete(`/api/asignaciones/${assignmentId}`).set(bearer(T.carla)).expect(204);
      expect(await filesOnDisk()).toBe(0);
    });
  });

});
