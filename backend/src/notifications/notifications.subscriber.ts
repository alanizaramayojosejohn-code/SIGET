import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import type {
  DataSource,
  EntityManager,
  EntitySubscriberInterface,
  InsertEvent,
  ObjectLiteral,
  RemoveEvent,
  UpdateEvent,
} from 'typeorm';
import { currentActorId } from '../audit/audit-context.js';
import { Notification } from './notification.entity.js';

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
  sustentacion: 'Sustentación',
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
@Injectable()
export class NotificationsSubscriber implements EntitySubscriberInterface {
  constructor(@InjectDataSource() dataSource: DataSource) {
    dataSource.subscribers.push(this);
  }

  async afterInsert(event: InsertEvent<ObjectLiteral>) {
    const table = event.metadata.tableName;
    const row = event.entity as Row;
    const m = event.manager;
    switch (table) {
      case 'tasks':
        return this.onTask(m, row);
      case 'submissions':
        return this.onSubmission(m, row);
      case 'reviews':
        return this.onReview(m, row);
      case 'thesis_tutors':
        return this.onTutor(m, row);
      case 'jury_members':
        return this.onJuror(m, row);
      case 'thesis_reports':
        return this.onReport(m, row);
      case 'defenses':
        return this.onDefense(m, row, 'Sustentación programada');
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
        if (changed(before, after, 'status')) return this.onThesisStatus(m, row);
        return;
      case 'defenses':
        if (changed(before, after, 'closedAt') && row.closedAt) return this.onRecordClosed(m, row);
        if (row.status === 'programada' && (changed(before, after, 'startsAt') || changed(before, after, 'place'))) {
          return this.onDefense(m, row, 'Sustentación reprogramada');
        }
        return;
      case 'evaluations':
        if (changed(before, after, 'verdict') && row.verdict) return this.onVerdict(m, row);
        return;
    }
  }

  async afterRemove(event: RemoveEvent<ObjectLiteral>) {
    if (event.metadata.tableName !== 'defenses') return;
    const row = (event.databaseEntity ?? event.entity) as Row | undefined;
    if (row?.thesisId) await this.onDefense(event.manager, row, 'Sustentación cancelada');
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

  private async onSubmission(m: EntityManager, row: Row) {
    const [r] = await m.query<{ created_by: string; title: string; student: string }[]>(
      `SELECT a.created_by, a.title, u.name AS student
         FROM tasks k JOIN assignments a ON a.id = k.assignment_id
         JOIN theses t ON t.id = k.thesis_id JOIN users u ON u.id = t.student_id
        WHERE k.id = $1`,
      [row.taskId],
    );
    if (!r) return;
    await this.send(m, [r.created_by], {
      kind: 'entrega',
      title: 'Nueva entrega por revisar',
      detail: `${r.student} · ${r.title} (v${String(row.version ?? 1)})`,
      link: '/revision',
    });
  }

  private async onReview(m: EntityManager, row: Row) {
    const [r] = await m.query<{ student_id: string; title: string }[]>(
      `SELECT t.student_id, a.title
         FROM tasks k JOIN assignments a ON a.id = k.assignment_id JOIN theses t ON t.id = k.thesis_id
        WHERE k.id = $1`,
      [row.taskId],
    );
    if (!r) return;
    const aprobado = row.decision === 'aprobado';
    await this.send(m, [r.student_id], {
      kind: 'revision',
      title: aprobado ? 'Entrega aprobada' : 'Entrega con observaciones',
      detail: r.title,
      link: `/tareas/${row.taskId as string}`,
    });
  }

  private async onTutor(m: EntityManager, row: Row) {
    const t = await this.thesis(m, row.thesisId);
    if (!t) return;
    await this.send(m, [row.tutorId as string], {
      kind: 'asignacion',
      title: `Te asignaron como ${ROLE_LABEL[row.role as string] ?? 'tutor'}`,
      detail: `${t.code} · ${t.student}`,
      link: '/mis-estudiantes',
    });
  }

  private async onJuror(m: EntityManager, row: Row) {
    const t = await this.thesis(m, row.thesisId);
    if (!t) return;
    await this.send(m, [row.jurorId as string], {
      kind: 'jurado',
      title: 'Te designaron miembro del jurado',
      detail: `${t.code} · ${t.title}`,
      link: '/designaciones',
    });
  }

  private async onReport(m: EntityManager, row: Row) {
    const t = await this.thesis(m, row.thesisId);
    if (!t) return;
    const aviso = { kind: 'informe', title: `Nuevo informe final (v${String(row.version)})`, detail: `${t.code} · ${t.student}` };
    await this.send(m, await this.tutors(m, t.id, 'asesor'), { ...aviso, link: `/tesis/${t.id}` });
    const jurors = await this.jurors(m, t.id);
    for (const j of jurors) {
      await this.send(m, [j.id], { ...aviso, link: j.role === 'jurado' ? `/evaluaciones/${t.id}` : `/tesis/${t.id}` });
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
      title: `Acta cerrada: sustentación ${resultado}`,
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
      title: `Tu tesis pasó a «${STATUS_LABEL[row.status as string] ?? String(row.status)}»`,
      detail: t.code,
      link: '/informe-final',
    });
  }

  private async onVerdict(m: EntityManager, row: Row) {
    const t = await this.thesis(m, row.thesisId);
    if (!t) return;
    const aviso = { kind: 'dictamen', title: `Dictamen del jurado: ${String(row.verdict)}`, detail: t.code };
    await this.send(m, [t.student_id], { ...aviso, link: '/informe-final' });
    await this.send(m, await this.tutors(m, t.id, 'asesor'), { ...aviso, link: `/tesis/${t.id}` });
  }
}

