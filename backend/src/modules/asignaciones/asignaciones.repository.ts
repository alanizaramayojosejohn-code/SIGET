import { DataSource, EntityManager } from 'typeorm';
import type { User } from '../usuarios/usuario.entity.js';
import { Assignment } from './asignacion.entity.js';
import type { ConsultaTareas } from './dto/asignacion.dto.js';
import { Submission } from './entrega.entity.js';
import { AssignmentMaterial } from './material-asignacion.entity.js';
import { Task } from './tarea.entity.js';

/** Relaciones con las que se arma la vista de una tarea. */
const RELACIONES_TAREA = {
  assignment: { creator: true, materials: true },
  thesis: { estudiante: true },
  submissions: true,
  reviews: { reviewer: true, submission: true },
  observations: { review: { reviewer: true, submission: true } },
} as const;

/**
 * Acceso a datos de entregas (asignaciones), sus materiales, las tareas por tesis y los envíos.
 * Es la única capa de este módulo que habla con TypeORM.
 */
export class AsignacionesRepository {
  constructor(
    private readonly db: DataSource,
    private readonly manager: EntityManager = db.manager,
  ) {}

  /** Ejecuta `trabajo` en una transacción; recibe un repositorio ligado a ella. */
  transaccion<T>(trabajo: (repo: AsignacionesRepository) => Promise<T>): Promise<T> {
    return this.db.transaction((tx) => trabajo(new AsignacionesRepository(this.db, tx)));
  }

  // ── Entregas (asignaciones) ──────────────────────────────────

  /** Página de entregas con su creador, tareas y materiales; `creadorId` limita a las de un docente. */
  listarAsignaciones(pagina: number, limite: number, creadorId?: string): Promise<[Assignment[], number]> {
    return this.manager.findAndCount(Assignment, {
      where: creadorId ? { createdBy: creadorId } : {},
      relations: { creator: true, tasks: true, materials: true },
      order: { dueAt: 'DESC', id: 'DESC' },
      skip: (pagina - 1) * limite,
      take: limite,
    });
  }

  /** Entrega con todo su detalle (materiales, tareas, estudiantes y envíos), o `null`. */
  buscarAsignacion(id: string): Promise<Assignment | null> {
    return this.manager.findOne(Assignment, {
      where: { id },
      relations: { creator: true, materials: true, tasks: { thesis: { estudiante: true }, submissions: true } },
    });
  }

  crearAsignacion(datos: Partial<Assignment>): Promise<Assignment> {
    return this.manager.save(this.manager.create(Assignment, datos));
  }

  async actualizarAsignacion(id: string, cambios: Partial<Assignment>): Promise<void> {
    await this.manager.save(Assignment, { id, ...cambios });
  }

  async eliminarAsignacion(asignacion: Assignment): Promise<void> {
    await this.manager.remove(asignacion);
  }

  // ── Materiales de ayuda ──────────────────────────────────────

  crearMaterial(datos: Partial<AssignmentMaterial>): Promise<AssignmentMaterial> {
    return this.manager.save(this.manager.create(AssignmentMaterial, datos));
  }

  async quitarMaterial(material: AssignmentMaterial): Promise<void> {
    await this.manager.remove(material);
  }

  // ── Tareas ───────────────────────────────────────────────────

  async crearTarea(asignacionId: string, tesisId: string): Promise<void> {
    await this.manager.save(this.manager.create(Task, { assignmentId: asignacionId, thesisId: tesisId }));
  }

  async quitarTareas(tareas: Task[]): Promise<void> {
    await this.manager.remove(tareas);
  }

  /** Tarea con entrega, materiales, estudiante, envíos, revisiones y observaciones, o `null`. */
  buscarTarea(id: string): Promise<Task | null> {
    return this.manager.findOne(Task, { where: { id }, relations: RELACIONES_TAREA });
  }

  /** Toma la tarea con candado de escritura (dos subidas no toman la misma versión). */
  bloquearTarea(id: string): Promise<Task | null> {
    return this.manager.findOne(Task, { where: { id }, lock: { mode: 'pessimistic_write' } });
  }

  guardarTarea(tarea: Task): Promise<Task> {
    return this.manager.save(tarea);
  }

  /** Página de tareas visibles según el rol del usuario, con los filtros de la consulta. */
  listarTareas(usuario: User, consulta: ConsultaTareas): Promise<[Task[], number]> {
    const { pagina, limite, estado, tesisId: idTesis, creadoPor } = consulta;
    const qb = this.manager
      .getRepository(Task)
      .createQueryBuilder('k')
      .innerJoinAndSelect('k.assignment', 'a')
      .innerJoinAndSelect('a.creator', 'c')
      .leftJoinAndSelect('a.materials', 'mat')
      .innerJoinAndSelect('k.thesis', 't')
      .innerJoinAndSelect('t.estudiante', 's')
      .leftJoinAndSelect('k.submissions', 'sub');

    if (usuario.role === 'universitario') qb.andWhere('t.estudianteId = :uid', { uid: usuario.id });
    else if (usuario.role === 'docente') {
      qb.andWhere('k.thesisId IN (SELECT thesis_id FROM thesis_tutors WHERE tutor_id = :uid)', { uid: usuario.id });
    } else if (usuario.role !== 'administrador') qb.andWhere('1 = 0');

    if (estado) qb.andWhere('k.status = :status', { status: estado });
    if (idTesis) qb.andWhere('k.thesisId = :thesisId', { thesisId: idTesis });
    if (creadoPor) qb.andWhere('a.createdBy = :createdBy', { createdBy: creadoPor });

    return qb
      .orderBy('a.dueAt', 'ASC')
      .addOrderBy('k.id', 'ASC')
      .skip((pagina - 1) * limite)
      .take(limite)
      .getManyAndCount();
  }

  /** Observaciones sin resolver de cada tarea (tabla de revisiones), en una sola consulta. */
  async contarObservacionesAbiertas(tareaIds: string[]): Promise<Map<string, number>> {
    if (!tareaIds.length) return new Map();
    const filas = await this.manager.query<{ task_id: string; n: number }[]>(
      `SELECT task_id, count(*)::int AS n FROM observations
       WHERE resolved = false AND task_id = ANY($1) GROUP BY task_id`,
      [tareaIds],
    );
    return new Map(filas.map((fila) => [fila.task_id, fila.n]));
  }

  // ── Envíos ───────────────────────────────────────────────────

  async ultimaVersionEnvio(tareaId: string): Promise<number> {
    return (await this.manager.maximum(Submission, 'version', { taskId: tareaId })) ?? 0;
  }

  crearEnvio(datos: Partial<Submission>): Promise<Submission> {
    return this.manager.save(this.manager.create(Submission, datos));
  }
}
