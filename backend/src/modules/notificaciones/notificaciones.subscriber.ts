import type {
  DataSource,
  EntityManager,
  EntitySubscriberInterface,
  InsertEvent,
  ObjectLiteral,
  RemoveEvent,
  UpdateEvent,
} from 'typeorm';
import { currentActorId } from '../../core/audit/audit-context.js';
import { Notification } from './notificacion.entity.js';

type Row = Record<string, unknown>;

interface Aviso {
  kind: string;
  title: string;
  detail?: string;
  link?: string | null;
}

interface TesisInfo {
  id: string;
  code: string;
  title: string;
  student_id: string;
  student: string;
}

const STATUS_LABEL: Record<string, string> = {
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

const ROLE_LABEL: Record<string, string> = {
  asesor: 'asesor principal',
  coasesor: 'co-asesor',
  metodologo: 'metodólogo',
};

const fecha = (value: unknown) =>
  new Intl.DateTimeFormat('es-BO', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: process.env.DISPLAY_TIMEZONE || 'America/La_Paz',
  }).format(new Date(value as string | Date));

/** Cambió un campo entre el estado anterior y el guardado. */
const changed = (before: Row, after: Row, field: string) =>
  after[field] !== undefined && JSON.stringify(before[field] ?? null) !== JSON.stringify(after[field] ?? null);

/**
 * Genera las notificaciones a partir de los cambios que se guardan, dentro de la misma transacción
 * (igual que la auditoría). Así cada módulo no necesita acordarse de avisar, y quien hizo el cambio
 * no se notifica a sí mismo.
 */
export class NotificationsSubscriber implements EntitySubscriberInterface {
  constructor( dataSource: DataSource) {
    dataSource.subscribers.push(this);
  }

  async afterInsert(event: InsertEvent<ObjectLiteral>) {
    const table = event.metadata.tableName;
    const row = event.entity as Row;
    const m = event.manager;
    switch (table) {
      case 'tasks':
        return this.onTask(m, row);
      case 'thesis_tutors':
        return this.onTutor(m, row);
      case 'jury_members':
        return this.onJuror(m, row);
      case 'document_advances':
        return this.onAdvance(m, row);
      case 'formal_submissions':
        // Un envío nuevo avisa a coordinación (falta designar) o a los tribunales (ya están designados).
        return this.onDocumentStatus(m, { id: row.documentId, estado: row.estado });
      case 'advance_observations':
        return this.onAdvanceObservation(m, row);
      case 'defenses':
        return this.onDefense(m, row, 'Defensa programada');
      case 'events':
        return this.onMeeting(m, row);
    }
  }

  async afterUpdate(event: UpdateEvent<ObjectLiteral>) {
    const after = event.entity as Row | undefined;
    const before = event.databaseEntity as Row | undefined;
    if (!after || !before) return;
    const row = { ...before, ...after };
    const m = event.manager;
    switch (event.metadata.tableName) {
      case 'theses':
        if (changed(before, after, 'estado')) return this.onThesisStatus(m, row);
        return;
      case 'defenses':
        if (changed(before, after, 'closedAt') && row.closedAt) return this.onRecordClosed(m, row);
        if (row.status === 'programada' && (changed(before, after, 'startsAt') || changed(before, after, 'place'))) {
          return this.onDefense(m, row, 'Defensa reprogramada');
        }
        return;
      case 'document_advances':
        if (changed(before, after, 'reviewStatus') && row.reviewStatus !== 'pendiente') {
          return this.onAdvanceReviewed(m, row);
        }
        return;
      case 'formal_submissions':
        if (changed(before, after, 'estado')) {
          const estado = row.estado === 'aprobado' ? 'aprobado_jurado' : row.estado === 'observado' ? 'observado_jurado' : row.estado;
          return this.onDocumentStatus(m, { id: row.documentId, estado });
        }
        return;
    }
  }

  async afterRemove(event: RemoveEvent<ObjectLiteral>) {
    if (event.metadata.tableName !== 'defenses') return;
    const row = (event.databaseEntity ?? event.entity) as Row | undefined;
    if (row?.thesisId) await this.onDefense(event.manager, row, 'Defensa cancelada');
  }

  // ── Destinatarios ────────────────────────────────────────────

  private async thesis(m: EntityManager, id: unknown): Promise<TesisInfo | null> {
    const [t] = await m.query<TesisInfo[]>(
      `SELECT t.id, t.code, t.title, t.student_id, u.name AS student
         FROM theses t JOIN users u ON u.id = t.student_id WHERE t.id = $1`,
      [id],
    );
    return t ?? null;
  }

  private async tutors(m: EntityManager, thesisId: string, role?: string): Promise<string[]> {
    const rows = await m.query<{ tutor_id: string }[]>(
      `SELECT tutor_id FROM thesis_tutors WHERE thesis_id = $1 ${role ? 'AND role = $2' : ''}`,
      role ? [thesisId, role] : [thesisId],
    );
    return rows.map((r) => r.tutor_id);
  }

  private async admins(m: EntityManager): Promise<string[]> {
    const rows = await m.query<{ id: string }[]>(`SELECT id FROM users WHERE (role = 'administrador' OR 'administrador' = ANY(extra_roles)) AND active`);
    return rows.map((r) => r.id);
  }

  private async jurors(m: EntityManager, thesisId: string): Promise<{ id: string; role: string }[]> {
    return m.query(
      `SELECT j.juror_id AS id, u.role FROM jury_members j JOIN users u ON u.id = j.juror_id WHERE j.thesis_id = $1`,
      [thesisId],
    );
  }

  /** Guarda el aviso para cada destinatario, sin repetir y sin incluir a quien hizo el cambio. */
  private async send(m: EntityManager, userIds: (string | null | undefined)[], aviso: Aviso) {
    const actor = currentActorId();
    const ids = [...new Set(userIds.filter((id): id is string => !!id && id !== actor))];
    if (!ids.length) return;
    // `create` instancia la entidad para que genere su UUIDv7.
    await m.insert(
      Notification,
      ids.map((userId) =>
        m.create(Notification, {
          userId,
          kind: aviso.kind,
          title: aviso.title.slice(0, 200),
          detail: (aviso.detail ?? '').slice(0, 500),
          link: aviso.link ?? null,
          readAt: null,
        }),
      ),
    );
  }

  // ── Casos ────────────────────────────────────────────────────

  private async onTask(m: EntityManager, row: Row) {
    const t = await this.thesis(m, row.thesisId);
    const [a] = await m.query<{ title: string; due_at: Date }[]>(`SELECT title, due_at FROM assignments WHERE id = $1`, [
      row.assignmentId,
    ]);
    if (!t || !a) return;
    await this.send(m, [t.student_id], {
      kind: 'tarea',
      title: `Nueva tarea: ${a.title}`,
      detail: `Vence el ${fecha(a.due_at)}`,
      link: `/tareas/${row.id as string}`,
    });
  }

  /** El tutor cerró su revisión de un avance: se avisa al estudiante una sola vez. */
  private async onAdvanceReviewed(m: EntityManager, row: Row) {
    const d = await this.document(m, row.documentId);
    if (!d) return;
    const t = await this.thesis(m, d.thesis_id);
    if (!t) return;
    const aprobado = row.reviewStatus === 'revisado';
    await this.send(m, [t.student_id], {
      kind: 'revision',
      title: aprobado ? `Tu avance del ${d.type} fue revisado` : `Tu avance del ${d.type} tiene observaciones`,
      detail: `${t.code} · v${String(row.version as number)}`,
      link: '/mi-proyecto',
    });
  }

  private async onTutor(m: EntityManager, row: Row) {
    const t = await this.thesis(m, row.tesisId);
    if (!t) return;
    await this.send(m, [row.tutorId as string], {
      kind: 'asignacion',
      title: `Te asignaron como ${ROLE_LABEL[row.rol as string] ?? 'tutor'}`,
      detail: `${t.code} · ${t.student}`,
      link: '/mis-estudiantes',
    });
  }

  private async onJuror(m: EntityManager, row: Row) {
    const t = await this.thesis(m, row.tesisId);
    if (!t) return;
    await this.send(m, [row.juradoId as string], {
      kind: 'jurado',
      title: 'Te designaron miembro del jurado',
      detail: `${t.code} · ${t.title}`,
      link: '/tesis-asignadas',
    });
  }

  /** Documento de etapa al que pertenece un avance u observación. */
  private async document(m: EntityManager, id: unknown) {
    const [d] = await m.query<{ thesis_id: string; type: string }[]>(
      `SELECT thesis_id, type FROM thesis_documents WHERE id = $1`,
      [id],
    );
    return d ?? null;
  }

  private async onAdvance(m: EntityManager, row: Row) {
    const d = await this.document(m, row.documentId);
    if (!d) return;
    const t = await this.thesis(m, d.thesis_id);
    if (!t) return;
    await this.send(m, await this.tutors(m, t.id), {
      kind: 'entrega',
      title: `Nuevo avance del ${d.type}`,
      detail: `${t.student} · v${String(row.version as number)}`,
      link: `/mis-estudiantes/${t.id}`,
    });
  }

  private async onAdvanceObservation(m: EntityManager, row: Row) {
    const d = await this.document(m, row.documentId);
    if (!d) return;
    const t = await this.thesis(m, d.thesis_id);
    if (!t) return;
    await this.send(m, [t.student_id], {
      kind: 'revision',
      title: `Nueva observación en tu ${d.type}`,
      detail: String(row.detail as string),
      link: '/mi-proyecto',
    });
  }

  private async onDocumentStatus(m: EntityManager, row: Row) {
    const d = await this.document(m, row.id);
    if (!d) return;
    const t = await this.thesis(m, d.thesis_id);
    if (!t) return;
    const detalle = `${t.code} · ${t.student}`;
    const alEstudiante = '/mi-proyecto';
    const alTutor = `/mis-estudiantes/${t.id}`;
    switch (row.estado) {
      case 'en_designacion':
        return this.send(m, await this.admins(m), {
          kind: 'jurado',
          title: `El ${d.type} espera la designación del tribunal`,
          detail: detalle,
          link: '/designaciones',
        });
      case 'en_revision_jurado':
        return this.send(m, (await this.jurors(m, t.id)).map((j) => j.id), {
          kind: 'jurado',
          title: `El ${d.type} está listo para dictaminar`,
          detail: detalle,
          link: '/tesis-asignadas',
        });
      case 'aprobado_jurado':
      case 'observado_jurado': {
        const aprobado = row.estado === 'aprobado_jurado';
        const aviso = {
          kind: 'dictamen',
          title: `El tribunal ${aprobado ? 'aprobó' : 'observó'} el ${d.type}`,
          detail: t.code,
        };
        await this.send(m, [t.student_id], { ...aviso, link: alEstudiante });
        return this.send(m, await this.tutors(m, t.id), { ...aviso, link: alTutor });
      }
    }
  }

  private async onDefense(m: EntityManager, row: Row, title: string) {
    const t = await this.thesis(m, row.thesisId);
    if (!t) return;
    const jurors = (await this.jurors(m, t.id)).map((j) => j.id);
    const cancelada = title.endsWith('cancelada');
    await this.send(m, [t.student_id, ...(await this.tutors(m, t.id)), ...jurors], {
      kind: 'sustentacion',
      title,
      detail: cancelada ? `${t.code} · ${t.student}` : `${t.code} · ${fecha(row.startsAt)} · ${String(row.place ?? '')}`,
      link: '/agenda',
    });
  }

  private async onRecordClosed(m: EntityManager, row: Row) {
    const t = await this.thesis(m, row.thesisId);
    if (!t) return;
    const resultado = row.result === 'aprobado' ? 'aprobada' : 'desaprobada';
    await this.send(m, [t.student_id, ...(await this.tutors(m, t.id))], {
      kind: 'acta',
      title: `Acta cerrada: defensa ${resultado}`,
      detail: `${t.code} · nota final ${String(row.finalScore ?? '—')}`,
      link: '/agenda',
    });
  }

  private async onMeeting(m: EntityManager, row: Row) {
    if (row.kind !== 'reunion' || !row.thesisId) return;
    const t = await this.thesis(m, row.thesisId);
    if (!t) return;
    await this.send(m, [t.student_id], {
      kind: 'reunion',
      title: `Nueva reunión: ${String(row.title)}`,
      detail: `${fecha(row.startsAt)}${row.location ? ` · ${String(row.location)}` : ''}`,
      link: '/agenda',
    });
  }

  private async onThesisStatus(m: EntityManager, row: Row) {
    const t = await this.thesis(m, row.id);
    if (!t) return;
    await this.send(m, [t.student_id], {
      kind: 'estado',
      title: `Tu tesis pasó a «${STATUS_LABEL[row.estado as string] ?? String(row.estado)}»`,
      detail: t.code,
      link: '/mi-proyecto',
    });
  }

}

