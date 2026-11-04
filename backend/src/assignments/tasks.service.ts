import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  StreamableFile,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { v7 as uuidv7 } from 'uuid';
import { FileStorage } from '../storage/file-storage.js';
import { ThesisTutor } from '../theses/thesis-tutor.entity.js';
import type { User } from '../users/user.entity.js';
import { ALLOWED_FILES, SUBMITTABLE } from './assignment.constants.js';
import type { ListTasksQuery } from './dto/assignment.dto.js';
import { Submission } from './submission.entity.js';
import { Task } from './task.entity.js';
import { submissionView, taskView } from './views.js';

const RELATIONS = {
  assignment: { creator: true },
  thesis: { student: true },
  submissions: true,
  reviews: { reviewer: true, submission: true },
  observations: { review: { reviewer: true, submission: true } },
} as const;

/** Nombre de archivo seguro: sin rutas ni caracteres de control, y corregida la codificación de multer. */
function cleanFileName(raw: string): string {
  const utf8 = Buffer.from(raw, 'latin1').toString('utf8');
  const base = Array.from(utf8, (c) => (c === '/' || c === '\\' || c.charCodeAt(0) < 32 ? '_' : c)).join('').trim();
  return base.slice(-255) || 'archivo';
}

@Injectable()
export class TasksService {
  constructor(
    @InjectRepository(Task) private readonly tasks: Repository<Task>,
    @InjectRepository(ThesisTutor) private readonly thesisTutors: Repository<ThesisTutor>,
    private readonly db: DataSource,
    private readonly storage: FileStorage,
  ) {}

  // ── Lectura ──────────────────────────────────────────────────

  async list(user: User, query: ListTasksQuery) {
    const qb = this.tasks
      .createQueryBuilder('k')
      .innerJoinAndSelect('k.assignment', 'a')
      .innerJoinAndSelect('a.creator', 'c')
      .innerJoinAndSelect('k.thesis', 't')
      .innerJoinAndSelect('t.student', 's')
      .leftJoinAndSelect('k.submissions', 'sub');

    if (user.role === 'universitario') qb.andWhere('t.studentId = :uid', { uid: user.id });
    else if (user.role === 'docente') {
      qb.andWhere('k.thesisId IN (SELECT thesis_id FROM thesis_tutors WHERE tutor_id = :uid)', { uid: user.id });
    } else if (user.role !== 'administrador') qb.andWhere('1 = 0');

    if (query.status) qb.andWhere('k.status = :status', { status: query.status });
    if (query.thesisId) qb.andWhere('k.thesisId = :thesisId', { thesisId: query.thesisId });
    if (query.createdBy) qb.andWhere('a.createdBy = :createdBy', { createdBy: query.createdBy });

    const [rows, total] = await qb
      .orderBy('a.dueAt', 'ASC')
      .addOrderBy('k.id', 'ASC')
      .skip((query.page - 1) * query.limit)
      .take(query.limit)
      .getManyAndCount();

    // Observaciones pendientes de cada tarea de la página, en una sola consulta.
    const pending = rows.length
      ? await this.db.query<{ task_id: string; n: number }[]>(
          `SELECT task_id, count(*)::int AS n FROM observations
           WHERE resolved = false AND task_id = ANY($1) GROUP BY task_id`,
          [rows.map((r) => r.id)],
        )
      : [];
    const openByTask = new Map(pending.map((p) => [p.task_id, p.n]));

    return {
      data: rows.map((t) => taskView(Object.assign(t, { openObservations: openByTask.get(t.id) ?? 0 }))),
      total,
      page: query.page,
      limit: query.limit,
    };
  }

  async get(user: User, id: string) {
    const task = await this.load(id);
    await this.assertCanView(user, task);
    return taskView(task);
  }

  private async load(id: string) {
    const task = await this.tasks.findOne({ where: { id }, relations: RELATIONS });
    if (!task) throw new NotFoundException('Tarea no encontrada');
    return task;
  }

  /** Estudiante dueño, docente tutor de la tesis (o creador de la entrega) o administrador. */
  private async assertCanView(user: User, task: Task) {
    if (user.role === 'administrador') return;
    if (user.role === 'universitario' && task.thesis.studentId === user.id) return;
    if (user.role === 'docente') {
      if (task.assignment.createdBy === user.id) return;
      if (await this.thesisTutors.existsBy({ thesisId: task.thesisId, tutorId: user.id })) return;
    }
    throw new ForbiddenException('No tienes acceso a esta tarea');
  }

  // ── Entrega de archivos ──────────────────────────────────────

  async submit(user: User, id: string, file: Express.Multer.File | undefined, comment?: string) {
    if (!file) throw new BadRequestException('Adjunta un archivo en el campo "file"');

    const task = await this.load(id);
    if (task.thesis.studentId !== user.id) throw new ForbiddenException('Esta tarea no es tuya');
    this.assertSubmittable(task.status);

    const originalName = cleanFileName(file.originalname);
    const extension = originalName.split('.').pop()?.toLowerCase() ?? '';
    const allowed = ALLOWED_FILES[extension];
    if (!allowed) throw new BadRequestException('Solo se admiten archivos PDF, DOCX o ZIP');
    if (!file.size || !file.buffer.subarray(0, allowed.magic.length).equals(allowed.magic)) {
      throw new BadRequestException(`El contenido no corresponde a un archivo .${extension} válido`);
    }

    const key = `submissions/${task.id}/${uuidv7()}.${extension}`;
    await this.storage.save(key, file.buffer);

    try {
      const submission = await this.db.transaction(async (tx) => {
        // Bloquea la tarea: dos subidas simultáneas no pueden tomar la misma versión.
        const locked = await tx.findOne(Task, { where: { id: task.id }, lock: { mode: 'pessimistic_write' } });
        if (!locked) throw new NotFoundException('Tarea no encontrada');
        this.assertSubmittable(locked.status);

        const last = (await tx.maximum(Submission, 'version', { taskId: task.id })) ?? 0;
        const saved = await tx.save(
          tx.create(Submission, {
            taskId: task.id,
            version: last + 1,
            originalName,
            storageKey: key,
            mimeType: allowed.mime,
            sizeBytes: file.size,
            comment: comment?.trim() ?? '',
            late: Date.now() > task.assignment.dueAt.getTime(),
            submittedBy: user.id,
          }),
        );
        locked.status = 'entregado';
        await tx.save(locked);
        return saved;
      });
      return submissionView(submission);
    } catch (error) {
      await this.storage.remove(key); // no dejar archivos huérfanos si la base de datos rechazó la entrega
      throw error;
    }
  }

  private assertSubmittable(status: Task['status']) {
    if (SUBMITTABLE.includes(status)) return;
    throw new ConflictException(
      status === 'aprobado' ? 'Esta tarea ya fue aprobada' : 'Tu entrega anterior aún está en revisión',
    );
  }

  async download(user: User, taskId: string, submissionId: string) {
    const task = await this.load(taskId);
    await this.assertCanView(user, task);

    const submission = task.submissions.find((s) => s.id === submissionId);
    if (!submission) throw new NotFoundException('Archivo no encontrado');

    let stream;
    try {
      stream = await this.storage.open(submission.storageKey);
    } catch {
      throw new NotFoundException('El archivo ya no está disponible');
    }
    const filename = encodeURIComponent(submission.originalName).replace(/['()*]/g, (c) => `%${c.charCodeAt(0).toString(16)}`);
    return new StreamableFile(stream, {
      type: submission.mimeType,
      disposition: `attachment; filename*=UTF-8''${filename}`,
    });
  }
}
