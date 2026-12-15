import { vi } from 'vitest';
import type { DataSource } from 'typeorm';
import { bearer, checklistPerfil, crearAppDePrueba, reiniciarBaseDatos, token } from './helpers.js';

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
  sofia: token('j2', 'sofia@sistemas.edu.bo', true, 'Sofía Ninaja'),
  lucia: token('j3', 'lucia@sistemas.edu.bo', true, 'Lucía Paredes'),
};

const pdf = (extra = 'contenido') => Buffer.from(`%PDF-1.4\n${extra}\n%%EOF`);
const futuro = () => new Date(Date.now() + 7 * 86_400_000).toISOString();

describe('Documentos de etapa (e2e)', () => {
  let app: Awaited<ReturnType<typeof crearAppDePrueba>>['app'];
  let db: DataSource;
  let http: Awaited<ReturnType<typeof crearAppDePrueba>>['http'];
  const ids: Record<string, string> = {};
  const tesis: Record<string, string> = {};
  let perfilAvanceId = '';
  let observacionId = '';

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
    for (const d of ['carla', 'hernan']) await rol(d, 'docente');
    for (const j of ['raul', 'sofia', 'lucia']) await rol(j, 'jurado');

    const crear = async (estudiante: string, tutor: string) =>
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
    tesis.diego = await crear('diego', 'carla');
    tesis.mariana = await crear('mariana', 'hernan');
  });

  afterAll(async () => {
    await reiniciarBaseDatos(db);
    await app.close();
  });

  const setStatus = (id: string, estado: string) =>
    http().patch(`/api/tesis/${id}`).set(bearer(T.admin)).send({ estado: estado }).expect(200);

  const docs = (who: string, id = tesis.diego) => http().get(`/api/tesis/${id}/documentos`).set(bearer(who));

  const subir = (tipo: 'perfil' | 'proyecto', who = T.diego, file = pdf(), nombre = `${tipo}.pdf`, id = tesis.diego) =>
    http().post(`/api/tesis/${id}/documentos/${tipo}/avances`).set(bearer(who)).attach('file', file, nombre);

  const designarJurado = () =>
    http()
      .put(`/api/tesis/${tesis.diego}/jurado`)
      .set(bearer(T.admin))
      .send({ juradoIds: [ids.raul, ids.sofia, ids.lucia] })
      .expect(200);

  describe('tema y perfil', () => {
    it('el asesor principal aprueba el tema; otro docente no puede', async () => {
      await http()
        .patch(`/api/tesis/${tesis.diego}`)
        .set(bearer(T.carla))
        .send({ estado: 'tema_aprobado' })
        .expect(200);

      // Hernán asesora otra tesis: no puede aprobar el tema de Diego.
      await http()
        .patch(`/api/tesis/${tesis.diego}`)
        .set(bearer(T.hernan))
        .send({ estado: 'tema_aprobado' })
        .expect(403);
    });

    it('aprobado el tema se abre el perfil en desarrollo', async () => {
      await http()
        .patch(`/api/tesis/${tesis.diego}`)
        .set(bearer(T.carla))
        .send({ estado: 'tema_aprobado' })
        .expect(200);

      const res = await docs(T.diego).expect(200);
      expect(res.body).toMatchObject({ fase: 'perfil', proyecto: null });
      expect(res.body.perfil).toMatchObject({ tipo: 'perfil', estado: 'en_desarrollo', versionActual: 0 });
    });

    it('solo el estudiante dueño sube avances', async () => {
      await http()
        .patch(`/api/tesis/${tesis.diego}`)
        .set(bearer(T.carla))
        .send({ estado: 'tema_aprobado' })
        .expect(200);

      await subir('perfil', T.mariana).expect(403);
      await subir('perfil', T.carla).expect(403);
      await subir('perfil', T.admin).expect(403);
      const v1 = await subir('perfil').expect(201);
      expect(v1.body).toMatchObject({ version: 1, nombreOriginal: 'perfil.pdf', origen: 'libre' });
    });

    const abrirTema = () =>
      http().patch(`/api/tesis/${tesis.diego}`).set(bearer(T.carla)).send({ estado: 'tema_aprobado' }).expect(200);

    /** El tutor aprueba el avance: queda listo para enviarse. */
    const revisar = (avanceId: string, decision: 'revisado' | 'observado' = 'revisado', comentario?: string, who = T.carla) =>
      http().post(`/api/tesis/avances/${avanceId}/revision`).set(bearer(who)).send({ decision, comentario });

    /** El estudiante envía formalmente uno de sus avances. */
    const enviar = (tipo: 'perfil' | 'proyecto', avanceId: string, who = T.diego) =>
      http().post(`/api/tesis/${tesis.diego}/documentos/${tipo}/envios`).set(bearer(who)).send({ avanceId });

    /** El perfil se vota con el formulario de evaluación; por defecto va completo y sin observaciones. */
    const votar = (
      tipo: 'perfil' | 'proyecto',
      who: string,
      decision: 'aprobado' | 'observado' = 'aprobado',
      comentario?: string,
      checklist: unknown = tipo === 'perfil' ? checklistPerfil() : undefined,
    ) =>
      http()
        .post(`/api/tesis/${tesis.diego}/documentos/${tipo}/dictamen-jurado`)
        .set(bearer(who))
        .send({ decision, comentario, checklist });

    const JURADO = () => [T.raul, T.sofia, T.lucia];

    /** Sube, aprueba el tutor y envía el avance; devuelve su id. */
    async function subirRevisarYEnviar(tipo: 'perfil' | 'proyecto', nombre = 'v') {
      const avance = (await subir(tipo, T.diego, pdf(nombre), `${tipo}-${nombre}.pdf`).expect(201)).body.id as string;
      await revisar(avance).expect(200);
      await enviar(tipo, avance).expect(201);
      return avance;
    }

    /** Lleva el perfil hasta la aprobación de los tres tribunales. */
    async function perfilAprobado() {
      await abrirTema();
      await subirRevisarYEnviar('perfil');
      await designarJurado();
      await http().post(`/api/tesis/${tesis.diego}/documentos/perfil/enviar-al-jurado`).set(bearer(T.admin)).expect(200);
      for (const who of JURADO()) await votar('perfil', who).expect(200);
    }

    it('emite avisos del ciclo documental', async () => {
      const inbox = async (who: string) =>
        (await http().get('/api/notificaciones').set(bearer(who)).expect(200)).body.datos as {
          tipo: string;
          titulo: string;
          detalle: string;
        }[];

      await abrirTema();
      const avance = (await subir('perfil').expect(201)).body.id as string;
      const nuevo = (await inbox(T.carla)).find((n) => n.tipo === 'entrega');
      expect(nuevo).toMatchObject({ titulo: 'Nuevo avance del perfil' });
      expect(nuevo!.detalle).toContain('v1');

      await http()
        .post(`/api/tesis/avances/${avance}/observaciones`)
        .set(bearer(T.carla))
        .send({ detalle: 'Falta el marco teórico' })
        .expect(201);
      expect((await inbox(T.diego)).find((n) => n.tipo === 'revision')).toMatchObject({
        titulo: 'Nueva observación en tu perfil',
      });

      const v2 = (await subir('perfil', T.diego, pdf('v2'), 'perfil-v2.pdf').expect(201)).body.id as string;
      await revisar(v2).expect(200);
      expect((await inbox(T.diego))[0].titulo).toBe('Tu avance del perfil fue revisado');

      await enviar('perfil', v2).expect(201);
      // Sin tribunales designados, el aviso llega a coordinación.
      expect((await inbox(T.admin))[0].titulo).toBe('El perfil espera la designación del tribunal');
    });

    it('flujo completo: avances, observación anclada, envío formal y votos del tribunal', async () => {
      await abrirTema();

      // Los avances son borradores: se pueden subir varios sin enviar nada.
      perfilAvanceId = (await subir('perfil', T.diego, pdf('v1'), 'perfil-v1.pdf').expect(201)).body.id;
      await subir('perfil', T.diego, pdf('v1b'), 'perfil-v1b.pdf').expect(201);

      // El tutor deja una observación anclada (página + cita).
      const obs = await http()
        .post(`/api/tesis/avances/${perfilAvanceId}/observaciones`)
        .set(bearer(T.carla))
        .send({ detalle: 'Revisar el objetivo general', pagina: 2, cita: 'Objetivo general' })
        .expect(201);
      observacionId = obs.body.id;
      expect(obs.body).toMatchObject({ tipo: 'anclada', pagina: 2, bloqueante: true, estado: 'abierta' });

      // Con una observación bloqueante abierta no se puede aprobar el avance, y sin aprobarlo no se envía.
      await revisar(perfilAvanceId).expect(409);
      await enviar('perfil', perfilAvanceId).expect(409);

      // El estudiante responde y el tutor la resuelve.
      await http()
        .patch(`/api/tesis/observaciones-avance/${observacionId}`)
        .set(bearer(T.diego))
        .send({ accion: 'responder', comentario: 'Corregido en la versión enviada' })
        .expect(200);
      await http()
        .patch(`/api/tesis/observaciones-avance/${observacionId}`)
        .set(bearer(T.carla))
        .send({ accion: 'resolver' })
        .expect(200);

      // El tutor aprueba el avance (lo habilita) y el estudiante lo envía.
      const aprobado = await revisar(perfilAvanceId).expect(200);
      expect(aprobado.body).toMatchObject({ estadoRevision: 'revisado' });
      const enviado = await enviar('perfil', perfilAvanceId).expect(201);
      expect(enviado.body.perfil.estado).toBe('en_designacion');
      expect(enviado.body.perfil.envios).toMatchObject([{ version: 1, estado: 'en_designacion', avanceId: perfilAvanceId }]);
      expect(enviado.body.perfil.avances[0]).toMatchObject({ versionEnviada: 1, enviable: false });

      // El mismo avance no se envía dos veces, ni mientras hay un envío en curso.
      await enviar('perfil', perfilAvanceId).expect(409);

      // Coordinación designa el tribunal y envía la versión.
      await designarJurado();
      await http().post(`/api/tesis/${tesis.diego}/documentos/perfil/enviar-al-jurado`).set(bearer(T.admin)).expect(200);

      // El tribunal exige unanimidad: mientras falte un voto, la etapa sigue pendiente.
      for (const who of [T.raul, T.sofia]) {
        const voto = await votar('perfil', who).expect(200);
        expect(voto.body.resultado).toBe('pendiente');
      }
      const ultimo = await votar('perfil', T.lucia).expect(200);
      expect(ultimo.body.resultado).toBe('aprobado');
      expect(ultimo.body.documentos.perfil.estado).toBe('aprobado_jurado');
      expect(ultimo.body.documentos.proyecto).toMatchObject({ tipo: 'proyecto', estado: 'en_desarrollo' });

      const detalle = await http().get(`/api/tesis/${tesis.diego}`).set(bearer(T.admin)).expect(200);
      expect(detalle.body.estado).toBe('en_desarrollo');

      // La etapa ya está cerrada: otro voto no cabe y no se pueden subir más borradores del perfil.
      await votar('perfil', T.lucia).expect(409);
      await subir('perfil').expect(409);
    });

    it('un solo voto observado devuelve el envío y el estudiante reenvía directo al tribunal', async () => {
      await abrirTema();
      const v1 = await subirRevisarYEnviar('perfil', 'v1');
      await designarJurado();
      await http().post(`/api/tesis/${tesis.diego}/documentos/perfil/enviar-al-jurado`).set(bearer(T.admin)).expect(200);

      // El administrador no vota; los miembros sí. Observar exige un comentario.
      await votar('perfil', T.admin).expect(403);
      await votar('perfil', T.raul, 'observado').expect(400);
      // El perfil exige el formulario completo; rechazar sin motivo alguno tampoco vale.
      await votar('perfil', T.raul, 'aprobado', undefined, null).expect(400);
      await votar('perfil', T.raul, 'aprobado', undefined, checklistPerfil().slice(1)).expect(400);
      await votar('perfil', T.raul, 'aprobado', undefined, checklistPerfil({ alcances: { valor: 'corregir', sugerencia: '' } })).expect(400);
      await votar(
        'perfil',
        T.raul,
        'observado',
        undefined,
        checklistPerfil({ alcances: { valor: 'corregir', sugerencia: 'Falta delimitar el alcance' } }),
      ).expect(200);
      await votar('perfil', T.sofia).expect(200);
      const cierre = await votar('perfil', T.lucia).expect(200);
      expect(cierre.body.resultado).toBe('observado');
      expect(cierre.body.documentos.perfil.estado).toBe('observado_jurado');
      expect(cierre.body.documentos.perfil.envios[0].estado).toBe('observado');

      // El avance enviado no se reenvía tal cual: se corrige en un avance nuevo, que el tutor vuelve a aprobar.
      await enviar('perfil', v1).expect(409);
      const v2 = (await subir('perfil', T.diego, pdf('v2'), 'perfil-v2.pdf').expect(201)).body.id as string;
      await enviar('perfil', v2).expect(409);
      await revisar(v2).expect(200);

      // Con tribunales ya designados, el reenvío va directo a ellos.
      const reenviado = await enviar('perfil', v2).expect(201);
      expect(reenviado.body.perfil.estado).toBe('en_revision_jurado');
      expect(reenviado.body.perfil.envios.map((s: { version: number }) => s.version)).toEqual([1, 2]);
      expect(reenviado.body.perfil.jurado.votos).toBe(0);
      // Los votos de la ronda devuelta quedan a mano para precargar la nueva revisión.
      const previos = reenviado.body.perfil.jurado.dictamenesPrevios as { actor: { id: string }; checklist: unknown[] }[];
      expect(previos).toHaveLength(3);
      expect(previos.every((p) => p.checklist.length === 26)).toBe(true);
    });

    it('aprobar el perfil con sugerencias pendientes lo aprueba: corregirlas es opcional', async () => {
      await abrirTema();
      await subirRevisarYEnviar('perfil');
      await designarJurado();
      await http().post(`/api/tesis/${tesis.diego}/documentos/perfil/enviar-al-jurado`).set(bearer(T.admin)).expect(200);

      const conSugerencias = checklistPerfil({
        indice_general: { valor: 'corregir', sugerencia: 'Numerar las páginas' },
        bibliografia: { valor: 'no_tiene', sugerencia: 'Agregar al menos 10 fuentes' },
      });
      await votar('perfil', T.raul, 'aprobado', undefined, conSugerencias).expect(200);
      await votar('perfil', T.sofia).expect(200);
      const cierre = await votar('perfil', T.lucia).expect(200);
      expect(cierre.body.resultado).toBe('aprobado');
      expect(cierre.body.documentos.perfil.estado).toBe('aprobado_jurado');
      expect(cierre.body.documentos.proyecto).toMatchObject({ tipo: 'proyecto', estado: 'en_desarrollo' });

      // Las sugerencias del tribunal siguen visibles para quien revise el proyecto.
      const voto = cierre.body.documentos.perfil.jurado.dictamenes.find(
        (d: { actor: { id: string } }) => d.actor.id === ids.raul,
      );
      expect(voto.checklist.filter((i: { valor: string }) => i.valor !== 'tiene')).toHaveLength(2);
    });

    it('sin asesor, el estudiante envía cualquier avance directo y espera la designación', async () => {
      await http().delete(`/api/tesis/${tesis.diego}/tutores/${ids.carla}`).set(bearer(T.admin)).expect(204);
      await http().patch(`/api/tesis/${tesis.diego}`).set(bearer(T.admin)).send({ estado: 'tema_aprobado' }).expect(200);
      const avance = (await subir('perfil').expect(201)).body.id as string;
      const enviado = await enviar('perfil', avance).expect(201);
      expect(enviado.body.perfil.estado).toBe('en_designacion');
    });

    it('con asesor solo se envía un avance que él aprobó, y el avance debe ser del propio perfil', async () => {
      await abrirTema();
      const avance = (await subir('perfil').expect(201)).body.id as string;
      await enviar('perfil', avance).expect(409); // sin revisar
      await revisar(avance, 'observado', 'Falta el resumen').expect(200);
      await enviar('perfil', avance).expect(409); // devuelto con observaciones
      await enviar('perfil', avance, T.mariana).expect(403);
      await enviar('perfil', '0190a1b2-0000-7000-8000-000000000000').expect(400);
      // El proyecto aún no existe.
      await enviar('proyecto', avance).expect(409);
    });

    it('un docente que no es asesor no revisa los avances', async () => {
      await abrirTema();
      const avance = (await subir('perfil').expect(201)).body.id as string;
      await revisar(avance, 'revisado', undefined, T.hernan).expect(403);
    });

    it('no se puede enviar al tribunal sin un envío del estudiante', async () => {
      await abrirTema();
      await setStatus(tesis.diego, 'en_revision');
      await designarJurado();
      await http().post(`/api/tesis/${tesis.diego}/documentos/perfil/enviar-al-jurado`).set(bearer(T.admin)).expect(409);
    });

    it('el proyecto aprobado por los tribunales habilita la defensa', async () => {
      await perfilAprobado();

      // Sin proyecto aprobado, aunque el estado diga «sustentacion», no se programa.
      await setStatus(tesis.diego, 'sustentacion');
      await http()
        .post('/api/defensas')
        .set(bearer(T.admin))
        .send({ tesisId: tesis.diego, iniciaEn: futuro(), modalidad: 'presencial', lugar: 'Aula 101' })
        .expect(409);

      // Proyecto: el tribunal ya está designado, así que el envío va directo a ellos.
      await setStatus(tesis.diego, 'en_desarrollo');
      const avance = (await subir('proyecto', T.diego, pdf('p1'), 'proyecto.pdf').expect(201)).body.id as string;
      await revisar(avance).expect(200);
      const enviado = await enviar('proyecto', avance).expect(201);
      expect(enviado.body.proyecto.estado).toBe('en_revision_jurado');

      for (const who of [T.raul, T.sofia]) {
        const parcial = await votar('proyecto', who).expect(200);
        expect(parcial.body.resultado).toBe('pendiente');
      }
      const final = await votar('proyecto', T.lucia).expect(200);
      expect(final.body.resultado).toBe('aprobado');

      const detalle = await http().get(`/api/tesis/${tesis.diego}`).set(bearer(T.admin)).expect(200);
      expect(detalle.body.estado).toBe('sustentacion');

      // Ahora la defensa queda habilitada.
      await http()
        .post('/api/defensas')
        .set(bearer(T.admin))
        .send({ tesisId: tesis.diego, iniciaEn: futuro(), modalidad: 'presencial', lugar: 'Aula 101' })
        .expect(201);
    }, 30_000);
  });
});
