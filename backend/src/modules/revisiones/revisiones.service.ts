import { DataSource, Repository } from 'typeorm';
import { Submission } from '../asignaciones/entrega.entity.js';
import { Task } from '../asignaciones/tarea.entity.js';
import { BadRequestError, ConflictError, ForbiddenError, NotFoundError } from '../../core/http/errors.js';
import { Observation } from './observacion.entity.js';
import { Review } from './revision.entity.js';
import type { User } from '../usuarios/usuario.entity.js';
import type { TareasService } from '../asignaciones/tareas.service.js';
import { vistaObservacion } from '../asignaciones/vistas.js';
import type { ListarObservacionesDto, RevisionDto } from './dto/revision.dto.js';

/** Revisión de entregas (aprobar/observar) y observaciones del estudiante. */
export class RevisionesService {
  constructor(
    private readonly tareas: Repository<Task>,
    private readonly observaciones: Repository<Observation>,
    private readonly db: DataSource,
    private readonly servicioTareas: TareasService,
  ) {}

  /**
   * El creador de la entrega (o un administrador) aprueba u observa la última versión subida.
   * Solo una tarea «entregado» se puede revisar; la tarea pasa al estado resultante.
   */
  async revisar(usuario: User, idTarea: string, dto: RevisionDto) {
    const tarea = await this.tareas.findOne({ where: { id: idTarea }, relations: { assignment: true } });
    if (!tarea) throw new NotFoundError('Tarea no encontrada');
    if (usuario.role !== 'administrador' && tarea.assignment.createdBy !== usuario.id) {
      throw new ForbiddenError('Solo quien creó la entrega puede revisarla');
    }

    const puntos = (dto.observations ?? []).map((punto) => punto.trim()).filter(Boolean);
    if (dto.decision === 'aprobado' && puntos.length) {
      throw new BadRequestError('Una entrega aprobada no lleva observaciones');
    }
    if (dto.decision === 'observado' && !puntos.length) {
      throw new BadRequestError('Indica al menos una observación');
    }

    await this.db.transaction(async (tx) => {
      // Bloquea la tarea: dos revisiones simultáneas no pueden resolver la misma entrega.
      const bloqueada = await tx.findOne(Task, { where: { id: idTarea }, lock: { mode: 'pessimistic_write' } });
      if (!bloqueada) throw new NotFoundError('Tarea no encontrada');
      if (bloqueada.status !== 'entregado') {
        throw new ConflictError(
          bloqueada.status === 'pendiente' ? 'El estudiante aún no entrega' : 'Esta entrega ya fue revisada',
        );
      }

      const ultima = await tx.findOne(Submission, { where: { taskId: idTarea }, order: { version: 'DESC' } });
      if (!ultima) throw new ConflictError('La tarea no tiene archivos para revisar');

      const revision = await tx.save(
        tx.create(Review, {
          taskId: idTarea,
          submissionId: ultima.id,
          reviewerId: usuario.id,
          decision: dto.decision,
          comment: dto.comment?.trim() ?? '',
        }),
      );
      for (const detalle of puntos) {
        await tx.save(tx.create(Observation, { reviewId: revision.id, taskId: idTarea, detail: detalle }));
      }
      bloqueada.status = dto.decision;
      await tx.save(bloqueada);
    });

    return this.servicioTareas.obtener(usuario, idTarea);
  }

  // ── Observaciones ────────────────────────────────────────────

  async listar(usuario: User, consulta: ListarObservacionesDto) {
    const qb = this.observaciones
      .createQueryBuilder('o')
      .innerJoinAndSelect('o.task', 'k')
      .innerJoinAndSelect('k.assignment', 'a')
      .innerJoinAndSelect('k.thesis', 't')
      .innerJoinAndSelect('o.review', 'r')
      .innerJoinAndSelect('r.reviewer', 'rv')
      .innerJoinAndSelect('r.submission', 'sub');

    if (usuario.role === 'universitario') qb.andWhere('t.estudianteId = :uid', { uid: usuario.id });
    else if (usuario.role === 'docente') {
      qb.andWhere('k.thesisId IN (SELECT thesis_id FROM thesis_tutors WHERE tutor_id = :uid)', { uid: usuario.id });
    } else if (usuario.role !== 'administrador') qb.andWhere('1 = 0');

    if (consulta.resolved !== undefined) qb.andWhere('o.resolved = :resolved', { resolved: consulta.resolved });
    if (consulta.thesisId) qb.andWhere('k.thesisId = :thesisId', { thesisId: consulta.thesisId });
    if (consulta.taskId) qb.andWhere('o.taskId = :taskId', { taskId: consulta.taskId });
    if (consulta.createdBy) qb.andWhere('r.reviewerId = :createdBy', { createdBy: consulta.createdBy });

    const [filas, total] = await qb
      .orderBy('o.createdAt', 'DESC')
      .addOrderBy('o.id', 'DESC')
      .skip((consulta.page - 1) * consulta.limit)
      .take(consulta.limit)
      .getManyAndCount();

    return {
      data: filas.map((observacion) => vistaObservacion(observacion, observacion.task.assignment.title)),
      total,
      page: consulta.page,
      limit: consulta.limit,
    };
  }

  /** El estudiante marca como levantada una observación de su tesis. Es idempotente. */
  async levantar(usuario: User, id: string) {
    const observacion = await this.observaciones.findOne({
      where: { id },
      relations: { task: { assignment: true, thesis: true }, review: { reviewer: true, submission: true } },
    });
    if (!observacion) throw new NotFoundError('Observación no encontrada');
    if (observacion.task.thesis.estudianteId !== usuario.id) {
      throw new ForbiddenError('Solo el estudiante de esta tesis puede levantar la observación');
    }

    if (!observacion.resolved) {
      observacion.resolved = true;
      observacion.resolvedAt = new Date();
      await this.observaciones.save(observacion);
    }
    return vistaObservacion(observacion, observacion.task.assignment.title);
  }
}
