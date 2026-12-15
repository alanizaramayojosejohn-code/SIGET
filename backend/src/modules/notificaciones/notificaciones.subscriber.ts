import type {
  DataSource,
  EntityManager,
  EntitySubscriberInterface,
  InsertEvent,
  ObjectLiteral,
  RemoveEvent,
  UpdateEvent,
} from 'typeorm';
import { idActorActual } from '../../core/auditoria/contexto-auditoria.js';
import { Notificacion } from './notificacion.entity.js';

type Fila = Record<string, unknown>;

interface Aviso {
  tipo: string;
  titulo: string;
  detalle?: string;
  enlace?: string | null;
}

interface TesisInfo {
  id: string;
  codigo: string;
  titulo: string;
  estudiante_id: string;
  estudiante: string;
}

const ETIQUETA_ESTADO: Record<string, string> = {
  propuesta: 'Propuesta',
  observada: 'Observada',
  tema_aprobado: 'Tema aprobado',
  en_desarrollo: 'En desarrollo',
  en_revision: 'En revisión',
  jurado: 'Con jurado',
  sustentacion: 'Defensa',
  aprobada: 'Aprobada',
  desaprobada: 'Desaprobada',
  archivada: 'Archivada',
};

const ETIQUETA_ROL: Record<string, string> = {
  asesor: 'asesor principal',
  coasesor: 'co-asesor',
  metodologo: 'metodólogo',
};

const fecha = (valor: unknown) =>
  new Intl.DateTimeFormat('es-BO', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: process.env.DISPLAY_TIMEZONE || 'America/La_Paz',
  }).format(new Date(valor as string | Date));

/** Cambió un campo entre el estado anterior y el guardado. */
const cambio = (antes: Fila, despues: Fila, campo: string) =>
  despues[campo] !== undefined && JSON.stringify(antes[campo] ?? null) !== JSON.stringify(despues[campo] ?? null);

/**
 * Genera las notificaciones a partir de los cambios que se guardan, dentro de la misma transacción
 * (igual que la auditoría). Así cada módulo no necesita acordarse de avisar, y quien hizo el cambio
 * no se notifica a sí mismo.
 */
export class NotificacionesSubscriber implements EntitySubscriberInterface {
  constructor(dataSource: DataSource) {
    dataSource.subscribers.push(this);
  }

  async afterInsert(evento: InsertEvent<ObjectLiteral>) {
    const tabla = evento.metadata.tableName;
    const fila = evento.entity as Fila;
    const m = evento.manager;
    switch (tabla) {
      case 'tareas':
        return this.alCrearTarea(m, fila);
      case 'tesis_tutores':
        return this.alAsignarTutor(m, fila);
      case 'miembros_jurado':
        return this.alDesignarJurado(m, fila);
      case 'avances_documento':
        return this.alSubirAvance(m, fila);
      case 'envios_formales':
        // Un envío nuevo avisa a coordinación (falta designar) o a los tribunales (ya están designados).
        return this.alCambiarEstadoDocumento(m, { id: fila.documentoId, estado: fila.estado });
      case 'observaciones_avance':
        return this.alCrearObservacion(m, fila);
      case 'defensas':
        return this.alProgramarDefensa(m, fila, 'Defensa programada');
      case 'eventos':
        return this.alCrearEvento(m, fila);
    }
  }

  async afterUpdate(evento: UpdateEvent<ObjectLiteral>) {
    const despues = evento.entity as Fila | undefined;
    const antes = evento.databaseEntity as Fila | undefined;
    if (!despues || !antes) return;
    const fila = { ...antes, ...despues };
    const m = evento.manager;
    switch (evento.metadata.tableName) {
      case 'tesis':
        if (cambio(antes, despues, 'estado')) return this.alCambiarEstadoTesis(m, fila);
        return;
      case 'defensas':
        if (cambio(antes, despues, 'cerradaEn') && fila.cerradaEn) return this.alCerrarActa(m, fila);
        if (fila.estado === 'programada' && (cambio(antes, despues, 'iniciaEn') || cambio(antes, despues, 'lugar'))) {
          return this.alProgramarDefensa(m, fila, 'Defensa reprogramada');
        }
        return;
      case 'avances_documento':
        if (cambio(antes, despues, 'estadoRevision') && fila.estadoRevision !== 'pendiente') {
          return this.alRevisarAvance(m, fila);
        }
        return;
      case 'envios_formales':
        if (cambio(antes, despues, 'estado')) {
          const estado =
            fila.estado === 'aprobado' ? 'aprobado_jurado' : fila.estado === 'observado' ? 'observado_jurado' : fila.estado;
          return this.alCambiarEstadoDocumento(m, { id: fila.documentoId, estado });
        }
        return;
    }
  }

  async afterRemove(evento: RemoveEvent<ObjectLiteral>) {
    if (evento.metadata.tableName !== 'defensas') return;
    const fila = (evento.databaseEntity ?? evento.entity) as Fila | undefined;
    if (fila?.tesisId) await this.alProgramarDefensa(evento.manager, fila, 'Defensa cancelada');
  }

  // ── Destinatarios ─────────────────────────────────────────────

  private async tesis(m: EntityManager, id: unknown): Promise<TesisInfo | null> {
    const [t] = await m.query<TesisInfo[]>(
      `SELECT t.id, t.codigo, t.titulo, t.estudiante_id, u.nombre AS estudiante
         FROM tesis t JOIN usuarios u ON u.id = t.estudiante_id WHERE t.id = $1`,
      [id],
    );
    return t ?? null;
  }

  private async tutores(m: EntityManager, tesisId: string, rol?: string): Promise<string[]> {
    const filas = await m.query<{ tutor_id: string }[]>(
      `SELECT tutor_id FROM tesis_tutores WHERE tesis_id = $1 ${rol ? 'AND rol = $2' : ''}`,
      rol ? [tesisId, rol] : [tesisId],
    );
    return filas.map((f) => f.tutor_id);
  }

  private async administradores(m: EntityManager): Promise<string[]> {
    const filas = await m.query<{ id: string }[]>(
      `SELECT id FROM usuarios WHERE (rol = 'administrador' OR 'administrador' = ANY(roles_extra)) AND activo`,
    );
    return filas.map((f) => f.id);
  }

  private async jurados(m: EntityManager, tesisId: string): Promise<{ id: string; rol: string }[]> {
    return m.query(
      `SELECT j.jurado_id AS id, u.rol FROM miembros_jurado j JOIN usuarios u ON u.id = j.jurado_id WHERE j.tesis_id = $1`,
      [tesisId],
    );
  }

  /** Guarda el aviso para cada destinatario, sin repetir y sin incluir a quien hizo el cambio. */
  private async enviar(m: EntityManager, usuarioIds: (string | null | undefined)[], aviso: Aviso) {
    const actor = idActorActual();
    const ids = [...new Set(usuarioIds.filter((id): id is string => !!id && id !== actor))];
    if (!ids.length) return;
    // `create` instancia la entidad para que genere su UUIDv7.
    await m.insert(
      Notificacion,
      ids.map((usuarioId) =>
        m.create(Notificacion, {
          usuarioId,
          tipo: aviso.tipo,
          titulo: aviso.titulo.slice(0, 200),
          detalle: (aviso.detalle ?? '').slice(0, 500),
          enlace: aviso.enlace ?? null,
          leidaEn: null,
        }),
      ),
    );
  }

  // ── Casos ─────────────────────────────────────────────────────

  private async alCrearTarea(m: EntityManager, fila: Fila) {
    const t = await this.tesis(m, fila.tesisId);
    const [a] = await m.query<{ titulo: string; vence_en: Date }[]>(
      `SELECT titulo, vence_en FROM asignaciones WHERE id = $1`,
      [fila.asignacionId],
    );
    if (!t || !a) return;
    await this.enviar(m, [t.estudiante_id], {
      tipo: 'tarea',
      titulo: `Nueva tarea: ${a.titulo}`,
      detalle: `Vence el ${fecha(a.vence_en)}`,
      enlace: `/tareas/${fila.id as string}`,
    });
  }

  /** El tutor cerró su revisión de un avance: se avisa al estudiante una sola vez. */
  private async alRevisarAvance(m: EntityManager, fila: Fila) {
    const d = await this.documento(m, fila.documentoId);
    if (!d) return;
    const t = await this.tesis(m, d.tesis_id);
    if (!t) return;
    const revisado = fila.estadoRevision === 'revisado';
    await this.enviar(m, [t.estudiante_id], {
      tipo: 'revision',
      titulo: revisado ? `Tu avance del ${d.tipo} fue revisado` : `Tu avance del ${d.tipo} tiene observaciones`,
      detalle: `${t.codigo} · v${String(fila.version as number)}`,
      enlace: '/mi-proyecto',
    });
  }

  private async alAsignarTutor(m: EntityManager, fila: Fila) {
    const t = await this.tesis(m, fila.tesisId);
    if (!t) return;
    await this.enviar(m, [fila.tutorId as string], {
      tipo: 'asignacion',
      titulo: `Te asignaron como ${ETIQUETA_ROL[fila.rol as string] ?? 'tutor'}`,
      detalle: `${t.codigo} · ${t.estudiante}`,
      enlace: '/mis-estudiantes',
    });
  }

  private async alDesignarJurado(m: EntityManager, fila: Fila) {
    const t = await this.tesis(m, fila.tesisId);
    if (!t) return;
    await this.enviar(m, [fila.juradoId as string], {
      tipo: 'jurado',
      titulo: 'Te designaron miembro del jurado',
      detalle: `${t.codigo} · ${t.titulo}`,
      enlace: '/tesis-asignadas',
    });
  }

  /** Documento de etapa al que pertenece un avance u observación. */
  private async documento(m: EntityManager, id: unknown) {
    const [d] = await m.query<{ tesis_id: string; tipo: string }[]>(
      `SELECT tesis_id, tipo FROM documentos_tesis WHERE id = $1`,
      [id],
    );
    return d ?? null;
  }

  private async alSubirAvance(m: EntityManager, fila: Fila) {
    const d = await this.documento(m, fila.documentoId);
    if (!d) return;
    const t = await this.tesis(m, d.tesis_id);
    if (!t) return;
    await this.enviar(m, await this.tutores(m, t.id), {
      tipo: 'entrega',
      titulo: `Nuevo avance del ${d.tipo}`,
      detalle: `${t.estudiante} · v${String(fila.version as number)}`,
      enlace: `/mis-estudiantes/${t.id}`,
    });
  }

  private async alCrearObservacion(m: EntityManager, fila: Fila) {
    const d = await this.documento(m, fila.documentoId);
    if (!d) return;
    const t = await this.tesis(m, d.tesis_id);
    if (!t) return;
    await this.enviar(m, [t.estudiante_id], {
      tipo: 'revision',
      titulo: `Nueva observación en tu ${d.tipo}`,
      detalle: String(fila.detalle as string),
      enlace: '/mi-proyecto',
    });
  }

  private async alCambiarEstadoDocumento(m: EntityManager, fila: Fila) {
    const d = await this.documento(m, fila.id);
    if (!d) return;
    const t = await this.tesis(m, d.tesis_id);
    if (!t) return;
    const detalle = `${t.codigo} · ${t.estudiante}`;
    const alEstudiante = '/mi-proyecto';
    const alTutor = `/mis-estudiantes/${t.id}`;
    switch (fila.estado) {
      case 'en_designacion':
        return this.enviar(m, await this.administradores(m), {
          tipo: 'jurado',
          titulo: `El ${d.tipo} espera la designación del tribunal`,
          detalle,
          enlace: '/designaciones',
        });
      case 'en_revision_jurado':
        return this.enviar(m, (await this.jurados(m, t.id)).map((j) => j.id), {
          tipo: 'jurado',
          titulo: `El ${d.tipo} está listo para dictaminar`,
          detalle,
          enlace: '/tesis-asignadas',
        });
      case 'aprobado_jurado':
      case 'observado_jurado': {
        const aprobado = fila.estado === 'aprobado_jurado';
        const aviso = {
          tipo: 'dictamen',
          titulo: `El tribunal ${aprobado ? 'aprobó' : 'observó'} el ${d.tipo}`,
          detalle: t.codigo,
        };
        await this.enviar(m, [t.estudiante_id], { ...aviso, enlace: alEstudiante });
        return this.enviar(m, await this.tutores(m, t.id), { ...aviso, enlace: alTutor });
      }
    }
  }

  private async alProgramarDefensa(m: EntityManager, fila: Fila, titulo: string) {
    const t = await this.tesis(m, fila.tesisId);
    if (!t) return;
    const jurados = (await this.jurados(m, t.id)).map((j) => j.id);
    const cancelada = titulo.endsWith('cancelada');
    await this.enviar(m, [t.estudiante_id, ...(await this.tutores(m, t.id)), ...jurados], {
      tipo: 'sustentacion',
      titulo,
      detalle: cancelada
        ? `${t.codigo} · ${t.estudiante}`
        : `${t.codigo} · ${fecha(fila.iniciaEn)} · ${String(fila.lugar ?? '')}`,
      enlace: '/agenda',
    });
  }

  private async alCerrarActa(m: EntityManager, fila: Fila) {
    const t = await this.tesis(m, fila.tesisId);
    if (!t) return;
    const resultado = fila.resultado === 'aprobado' ? 'aprobada' : 'desaprobada';
    await this.enviar(m, [t.estudiante_id, ...(await this.tutores(m, t.id))], {
      tipo: 'acta',
      titulo: `Acta cerrada: defensa ${resultado}`,
      detalle: `${t.codigo} · nota final ${String(fila.notaFinal ?? '—')}`,
      enlace: '/agenda',
    });
  }

  private async alCrearEvento(m: EntityManager, fila: Fila) {
    if (fila.tipo !== 'reunion' || !fila.tesisId) return;
    const t = await this.tesis(m, fila.tesisId);
    if (!t) return;
    await this.enviar(m, [t.estudiante_id], {
      tipo: 'reunion',
      titulo: `Nueva reunión: ${String(fila.titulo)}`,
      detalle: `${fecha(fila.iniciaEn)}${fila.lugar ? ` · ${String(fila.lugar)}` : ''}`,
      enlace: '/agenda',
    });
  }

  private async alCambiarEstadoTesis(m: EntityManager, fila: Fila) {
    const t = await this.tesis(m, fila.id);
    if (!t) return;
    await this.enviar(m, [t.estudiante_id], {
      tipo: 'estado',
      titulo: `Tu tesis pasó a «${ETIQUETA_ESTADO[fila.estado as string] ?? String(fila.estado)}»`,
      detalle: t.codigo,
      enlace: '/mi-proyecto',
    });
  }
}
