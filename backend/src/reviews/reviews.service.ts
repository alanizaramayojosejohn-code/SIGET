import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { Submission } from '../assignments/submission.entity.js';
import { Task } from '../assignments/task.entity.js';
import { TasksService } from '../assignments/tasks.service.js';
import type { User } from '../users/user.entity.js';
import type { ListObservationsQuery, ReviewDto } from './dto/review.dto.js';
import { Observation } from './observation.entity.js';
import { Review } from './review.entity.js';
import { observationView } from './views.js';

@Injectable()
export class ReviewsService {
  constructor(
    @InjectRepository(Task) private readonly tasks: Repository<Task>,
    @InjectRepository(Observation) private readonly observations: Repository<Observation>,
    private readonly db: DataSource,
    private readonly tasksService: TasksService,
  ) {}

  /**
   * El creador de la entrega (o un administrador) aprueba u observa la última versión subida.
   * Solo una tarea «entregado» se puede revisar; la tarea pasa al estado resultante.
   */
  async review(user: User, taskId: string, dto: ReviewDto) {
    const task = await this.tasks.findOne({ where: { id: taskId }, relations: { assignment: true } });
    if (!task) throw new NotFoundException('Tarea no encontrada');
    if (user.role !== 'administrador' && task.assignment.createdBy !== user.id) {
      throw new ForbiddenException('Solo quien creó la entrega puede revisarla');
    }

    const points = (dto.observations ?? []).map((o) => o.trim()).filter(Boolean);
    if (dto.decision === 'aprobado' && points.length) {
      throw new BadRequestException('Una entrega aprobada no lleva observaciones');
    }
    if (dto.decision === 'observado' && !points.length) {
      throw new BadRequestException('Indica al menos una observación');
    }

    await this.db.transaction(async (tx) => {
      // Bloquea la tarea: dos revisiones simultáneas no pueden resolver la misma entrega.
      const locked = await tx.findOne(Task, { where: { id: taskId }, lock: { mode: 'pessimistic_write' } });
      if (!locked) throw new NotFoundException('Tarea no encontrada');
      if (locked.status !== 'entregado') {
        throw new ConflictException(
          locked.status === 'pendiente' ? 'El estudiante aún no entrega' : 'Esta entrega ya fue revisada',
        );
      }

      const latest = await tx.findOne(Submission, { where: { taskId }, order: { version: 'DESC' } });
      if (!latest) throw new ConflictException('La tarea no tiene archivos para revisar');

      const review = await tx.save(
        tx.create(Review, {
          taskId,
          submissionId: latest.id,
          reviewerId: user.id,
          decision: dto.decision,
          comment: dto.comment?.trim() ?? '',
        }),
      );
      for (const detail of points) {
        await tx.save(tx.create(Observation, { reviewId: review.id, taskId, detail }));
      }
      locked.status = dto.decision;
      await tx.save(locked);
    });

    return this.tasksService.get(user, taskId);
  }

  // ── Observaciones ────────────────────────────────────────────

  async list(user: User, query: ListObservationsQuery) {
    const qb = this.observations
      .createQueryBuilder('o')
      .innerJoinAndSelect('o.task', 'k')
      .innerJoinAndSelect('k.assignment', 'a')
      .innerJoinAndSelect('k.thesis', 't')
      .innerJoinAndSelect('o.review', 'r')
      .innerJoinAndSelect('r.reviewer', 'rv')
      .innerJoinAndSelect('r.submission', 'sub');

    if (user.role === 'universitario') qb.andWhere('t.estudianteId = :uid', { uid: user.id });
    else if (user.role === 'docente') {
      qb.andWhere('k.thesisId IN (SELECT thesis_id FROM thesis_tutors WHERE tutor_id = :uid)', { uid: user.id });
    } else if (user.role !== 'administrador') qb.andWhere('1 = 0');

    if (query.resolved !== undefined) qb.andWhere('o.resolved = :resolved', { resolved: query.resolved });
    if (query.thesisId) qb.andWhere('k.thesisId = :thesisId', { thesisId: query.thesisId });
    if (query.taskId) qb.andWhere('o.taskId = :taskId', { taskId: query.taskId });
    if (query.createdBy) qb.andWhere('r.reviewerId = :createdBy', { createdBy: query.createdBy });

    const [rows, total] = await qb
      .orderBy('o.createdAt', 'DESC')
      .addOrderBy('o.id', 'DESC')
      .skip((query.page - 1) * query.limit)
      .take(query.limit)
      .getManyAndCount();

    return {
      data: rows.map((o) => observationView(o, o.task.assignment.title)),
      total,
      page: query.page,
      limit: query.limit,
    };
  }

  /** El estudiante marca como levantada una observación de su tesis. Es idempotente. */
  async resolve(user: User, id: string) {
    const observation = await this.observations.findOne({
      where: { id },
      relations: { task: { assignment: true, thesis: true }, review: { reviewer: true, submission: true } },
    });
    if (!observation) throw new NotFoundException('Observación no encontrada');
    if (observation.task.thesis.estudianteId !== user.id) {
      throw new ForbiddenException('Solo el estudiante de esta tesis puede levantar la observación');
    }

    if (!observation.resolved) {
      observation.resolved = true;
      observation.resolvedAt = new Date();
      await this.observations.save(observation);
    }
    return observationView(observation, observation.task.assignment.title);
  }
}
