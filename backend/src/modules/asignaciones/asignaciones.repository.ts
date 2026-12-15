import { DataSource, EntityManager } from 'typeorm';
import type { Usuario } from '../usuarios/usuario.entity.js';
import { Asignacion } from './asignacion.entity.js';
import type { ConsultaTareas } from './dto/asignacion.dto.js';
import { MaterialAsignacion } from './material-asignacion.entity.js';
import { Tarea } from './tarea.entity.js';

/** Relaciones con las que se arma la vista de una tarea. */
const RELACIONES_TAREA = {
  asignacion: { creador: true, materiales: true },
  tesis: { estudiante: true },
  avances: { documento: true, observaciones: { autor: true } },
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
  listarAsignaciones(pagina: number, limite: number, creadorId?: string): Promise<[Asignacion[], number]> {
    return this.manager.findAndCount(Asignacion, {
      where: creadorId ? { creadoPor: creadorId } : {},
      relations: { creador: true, tareas: true, materiales: true },
      order: { venceEn: 'DESC', id: 'DESC' },
      skip: (pagina - 1) * limite,
      take: limite,
    });
  }

  /** Entrega con todo su detalle (materiales, tareas, estudiantes y envíos), o `null`. */
  buscarAsignacion(id: string): Promise<Asignacion | null> {
    return this.manager.findOne(Asignacion, {
      where: { id },
      relations: { creador: true, materiales: true, tareas: { tesis: { estudiante: true }, avances: true } },
    });
  }

  crearAsignacion(datos: Partial<Asignacion>): Promise<Asignacion> {
    return this.manager.save(this.manager.create(Asignacion, datos));
  }

  async actualizarAsignacion(id: string, cambios: Partial<Asignacion>): Promise<void> {
    await this.manager.save(Asignacion, { id, ...cambios });
  }

  async eliminarAsignacion(asignacion: Asignacion): Promise<void> {
    await this.manager.remove(asignacion);
  }

  // ── Materiales de ayuda ──────────────────────────────────────

  crearMaterial(datos: Partial<MaterialAsignacion>): Promise<MaterialAsignacion> {
    return this.manager.save(this.manager.create(MaterialAsignacion, datos));
  }

  async quitarMaterial(material: MaterialAsignacion): Promise<void> {
    await this.manager.remove(material);
  }

  // ── Tareas ───────────────────────────────────────────────────

  async crearTarea(asignacionId: string, tesisId: string): Promise<void> {
    await this.manager.save(this.manager.create(Tarea, { asignacionId, tesisId }));
  }

  async quitarTareas(tareas: Tarea[]): Promise<void> {
    await this.manager.remove(tareas);
  }

  /** Tarea con entrega, materiales, estudiante y avances con sus observaciones, o `null`. */
  buscarTarea(id: string): Promise<Tarea | null> {
    return this.manager.findOne(Tarea, { where: { id }, relations: RELACIONES_TAREA });
  }

  /** Página de tareas visibles según el rol del usuario, con los filtros de la consulta. */
  listarTareas(usuario: Usuario, consulta: ConsultaTareas): Promise<[Tarea[], number]> {
    const { pagina, limite, estado, tesisId: idTesis, creadoPor } = consulta;
    const qb = this.manager
      .getRepository(Tarea)
      .createQueryBuilder('k')
      .innerJoinAndSelect('k.asignacion', 'a')
      .innerJoinAndSelect('a.creador', 'c')
      .leftJoinAndSelect('a.materiales', 'mat')
      .innerJoinAndSelect('k.tesis', 't')
      .innerJoinAndSelect('t.estudiante', 's')
      .leftJoinAndSelect('k.avances', 'av')
      .leftJoinAndSelect('av.documento', 'avd')
      .leftJoinAndSelect('av.observaciones', 'avo')
      .leftJoinAndSelect('avo.autor', 'avoa');

    if (usuario.rol === 'universitario') qb.andWhere('t.estudianteId = :usuarioId', { usuarioId: usuario.id });
    else if (usuario.rol === 'docente') {
      qb.andWhere('k.tesisId IN (SELECT tesis_id FROM tesis_tutores WHERE tutor_id = :usuarioId)', { usuarioId: usuario.id });
    } else if (usuario.rol !== 'administrador') qb.andWhere('1 = 0');

    if (estado) qb.andWhere('k.estado = :estado', { estado });
    if (idTesis) qb.andWhere('k.tesisId = :tesisId', { tesisId: idTesis });
    if (creadoPor) qb.andWhere('a.creadoPor = :creadoPor', { creadoPor });

    return qb
      .orderBy('a.venceEn', 'ASC')
      .addOrderBy('k.id', 'ASC')
      .skip((pagina - 1) * limite)
      .take(limite)
      .getManyAndCount();
  }

  // ── Para el cronograma ───────────────────────────────────────

  /** Tareas del estudiante aún abiertas cuya fecha límite cae en el rango. */
  tareasAbiertasDeEstudiante(estudianteId: string, estados: string[], desde: Date, hasta: Date): Promise<Tarea[]> {
    return this.manager
      .getRepository(Tarea)
      .createQueryBuilder('k')
      .innerJoinAndSelect('k.asignacion', 'a')
      .innerJoinAndSelect('k.tesis', 't')
      .innerJoinAndSelect('t.estudiante', 's')
      .innerJoinAndSelect('a.creador', 'c')
      .where('t.estudianteId = :usuarioId', { usuarioId: estudianteId })
      .andWhere('k.estado IN (:...abiertos)', { abiertos: estados })
      .andWhere('a.venceEn BETWEEN :desde AND :hasta', { desde, hasta })
      .getMany();
  }

  /** Entregas del docente con fecha límite en el rango, con cuántas tareas siguen abiertas. */
  entregasConPendientes(
    creadorId: string,
    estados: string[],
    desde: Date,
    hasta: Date,
  ): Promise<{ id: string; titulo: string; venceEn: Date; pendientes: number }[]> {
    return this.manager
      .getRepository(Asignacion)
      .createQueryBuilder('a')
      .innerJoin('a.tareas', 'k', 'k.estado IN (:...abiertos)', { abiertos: estados })
      .select('a.id', 'id')
      .addSelect('a.titulo', 'titulo')
      .addSelect('a.venceEn', 'venceEn')
      .addSelect('count(k.id)::int', 'pendientes')
      .where('a.creadoPor = :usuarioId', { usuarioId: creadorId })
      .andWhere('a.venceEn BETWEEN :desde AND :hasta', { desde, hasta })
      .groupBy('a.id')
      .getRawMany<{ id: string; titulo: string; venceEn: Date; pendientes: number }>();
  }
}
