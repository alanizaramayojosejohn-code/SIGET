import { DataSource, EntityManager } from 'typeorm';
import { TesisRepository } from '../tesis/tesis.repository.js';
import type { User } from '../usuarios/usuario.entity.js';
import { DURACION_DEFENSA_MINUTOS } from './constantes.js';
import { Defense } from './defensa.entity.js';
import type { ListarDefensasDto } from './dto/defensa.dto.js';

/** Relaciones que acompañan a una defensa en cualquier lectura de la API. */
const RELACIONES = {
  scheduler: true,
  grader: true,
  thesis: { estudiante: true, tutores: true, jurado: { jurado: true } },
} as const;

/**
 * Acceso a datos de defensas y de su acta. La tesis y su jurado se piden al
 * `TesisRepository`, que comparte la transacción cuando hace falta.
 */
export class DefensasRepository {
  constructor(
    private readonly db: DataSource,
    private readonly manager: EntityManager = db.manager,
  ) {}

  /** Ejecuta `trabajo` en una transacción; recibe los repositorios de defensas y de tesis ligados a ella. */
  transaccion<T>(trabajo: (defensas: DefensasRepository, tesis: TesisRepository) => Promise<T>): Promise<T> {
    return this.db.transaction((tx) => trabajo(new DefensasRepository(this.db, tx), new TesisRepository(this.db, tx)));
  }

  // ── Consulta ─────────────────────────────────────────────────

  /** Lista paginada, limitada a lo que el rol del usuario puede ver, con los filtros de la consulta. */
  listarVisibles(usuario: User, consulta: ListarDefensasDto): Promise<[Defense[], number]> {
    const qb = this.manager
      .getRepository(Defense)
      .createQueryBuilder('d')
      .innerJoinAndSelect('d.thesis', 't')
      .innerJoinAndSelect('t.estudiante', 's')
      .leftJoinAndSelect('t.tutores', 'tt')
      .leftJoinAndSelect('t.jurado', 'jm')
      .leftJoinAndSelect('jm.jurado', 'ju')
      .leftJoinAndSelect('d.grader', 'gr')
      .innerJoinAndSelect('d.scheduler', 'sc');

    const comoJurado = 't.id IN (SELECT thesis_id FROM jury_members WHERE juror_id = :uid)';
    if (usuario.role === 'universitario') qb.andWhere('t.estudianteId = :uid', { uid: usuario.id });
    else if (usuario.role === 'docente') {
      qb.andWhere(`(t.id IN (SELECT thesis_id FROM thesis_tutors WHERE tutor_id = :uid) OR ${comoJurado})`, {
        uid: usuario.id,
      });
    } else if (usuario.role === 'jurado') qb.andWhere(comoJurado, { uid: usuario.id });
    else if (usuario.role !== 'administrador') qb.andWhere('1 = 0');

    if (consulta.tesisId) qb.andWhere('t.id = :thesisId', { thesisId: consulta.tesisId });
    if (consulta.juryMember) {
      qb.andWhere(
        `EXISTS (
           SELECT 1 FROM jury_members jm_filter
            WHERE jm_filter.thesis_id = t.id AND jm_filter.juror_id = :juryMember
         )`,
        { juryMember: consulta.juryMember },
      );
    }
    if (consulta.estado) qb.andWhere('d.status = :status', { status: consulta.estado });
    if (consulta.desde) qb.andWhere('d.startsAt >= :from', { from: new Date(consulta.desde) });
    if (consulta.hasta) qb.andWhere('d.startsAt <= :to', { to: new Date(consulta.hasta) });
    if (consulta.cerrada !== undefined) {
      qb.andWhere(consulta.cerrada ? 'd.closedAt IS NOT NULL' : 'd.closedAt IS NULL');
    }

    return qb
      .orderBy('d.startsAt', 'ASC')
      .addOrderBy('d.id', 'ASC')
      .skip((consulta.pagina - 1) * consulta.limite)
      .take(consulta.limite)
      .getManyAndCount();
  }

  /** Defensas programadas en el rango, de las tesis a las que el rol del usuario tiene acceso. */
  programadasVisibles(usuario: User, desde: Date, hasta: Date, limite: number): Promise<Defense[]> {
    const qb = this.manager
      .getRepository(Defense)
      .createQueryBuilder('d')
      .innerJoinAndSelect('d.thesis', 't')
      .innerJoinAndSelect('t.estudiante', 's')
      .where(`d.status = 'programada'`)
      .andWhere('d.startsAt BETWEEN :from AND :to', { from: desde, to: hasta });

    const comoJurado = 't.id IN (SELECT thesis_id FROM jury_members WHERE juror_id = :uid)';
    if (usuario.role === 'universitario') qb.andWhere('t.estudianteId = :uid', { uid: usuario.id });
    else if (usuario.role === 'docente') {
      qb.andWhere(`(t.id IN (SELECT thesis_id FROM thesis_tutors WHERE tutor_id = :uid) OR ${comoJurado})`, {
        uid: usuario.id,
      });
    } else if (usuario.role === 'jurado') qb.andWhere(comoJurado, { uid: usuario.id });
    else if (usuario.role !== 'administrador') return Promise.resolve([]);

    return qb.orderBy('d.startsAt', 'ASC').take(limite).getMany();
  }

  /** Defensa con tesis, estudiante, tutores, jurado y quien la programó, o `null`. */
  buscarCompleta(id: string): Promise<Defense | null> {
    return this.manager.findOne(Defense, { where: { id }, relations: RELACIONES });
  }

  /** Defensa sin relaciones, o `null`. */
  buscarSimple(id: string): Promise<Defense | null> {
    return this.manager.findOneBy(Defense, { id });
  }

  existeParaTesis(tesisId: string): Promise<boolean> {
    return this.manager.existsBy(Defense, { thesisId: tesisId });
  }

  // ── Escritura ────────────────────────────────────────────────

  crear(datos: Partial<Defense>): Promise<Defense> {
    return this.manager.save(this.manager.create(Defense, datos));
  }

  guardar(defensa: Defense): Promise<Defense> {
    return this.manager.save(defensa);
  }

  async eliminar(defensa: Defense): Promise<void> {
    await this.manager.remove(defensa);
  }

  /** Toma la defensa con candado de escritura, o `null` si no existe. */
  bloquear(id: string): Promise<Defense | null> {
    return this.manager.findOne(Defense, { where: { id }, lock: { mode: 'pessimistic_write' } });
  }

  /** Candado global de programación: dos defensas no se cruzan por una carrera. */
  async bloquearProgramacion(): Promise<void> {
    await this.manager.query(`SELECT pg_advisory_xact_lock(hashtext('defense-scheduling'))`);
  }

  /** ¿Algún miembro del jurado de la tesis tiene otra defensa a menos de `DURACION_DEFENSA_MINUTOS`? */
  async hayChoqueJurado(tesisId: string, inicio: Date, exceptoId?: string): Promise<boolean> {
    const choque = await this.manager.query<{ id: string }[]>(
      `SELECT d.id FROM defenses d
         JOIN jury_members other ON other.thesis_id = d.thesis_id
         JOIN jury_members mine ON mine.juror_id = other.juror_id AND mine.thesis_id = $1
        WHERE d.status = 'programada'
          AND d.thesis_id <> $1
          AND ($3::uuid IS NULL OR d.id <> $3)
          AND d.starts_at > $2::timestamptz - make_interval(mins => $4)
          AND d.starts_at < $2::timestamptz + make_interval(mins => $4)
        LIMIT 1`,
      [tesisId, inicio, exceptoId ?? null, DURACION_DEFENSA_MINUTOS],
    );
    return choque.length > 0;
  }
}
