import { DataSource, EntityManager } from 'typeorm';
import { TesisRepository } from '../tesis/tesis.repository.js';
import type { Usuario } from '../usuarios/usuario.entity.js';
import { DURACION_DEFENSA_MINUTOS } from './constantes.js';
import { Defensa } from './defensa.entity.js';
import type { ListarDefensasDto } from './dto/defensa.dto.js';

/** Relaciones que acompañan a una defensa en cualquier lectura de la API. */
const RELACIONES = {
  programador: true,
  calificador: true,
  tesis: { estudiante: true, tutores: true, jurado: { jurado: true } },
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
  listarVisibles(usuario: Usuario, consulta: ListarDefensasDto): Promise<[Defensa[], number]> {
    const qb = this.manager
      .getRepository(Defensa)
      .createQueryBuilder('d')
      .innerJoinAndSelect('d.tesis', 't')
      .innerJoinAndSelect('t.estudiante', 's')
      .leftJoinAndSelect('t.tutores', 'tt')
      .leftJoinAndSelect('t.jurado', 'jm')
      .leftJoinAndSelect('jm.jurado', 'ju')
      .leftJoinAndSelect('d.calificador', 'gr')
      .innerJoinAndSelect('d.programador', 'sc');

    const comoJurado = 't.id IN (SELECT tesis_id FROM miembros_jurado WHERE jurado_id = :usuarioId)';
    if (usuario.rol === 'universitario') qb.andWhere('t.estudianteId = :usuarioId', { usuarioId: usuario.id });
    else if (usuario.rol === 'docente') {
      qb.andWhere(`(t.id IN (SELECT tesis_id FROM tesis_tutores WHERE tutor_id = :usuarioId) OR ${comoJurado})`, {
        usuarioId: usuario.id,
      });
    } else if (usuario.rol === 'jurado') qb.andWhere(comoJurado, { usuarioId: usuario.id });
    else if (usuario.rol !== 'administrador') qb.andWhere('1 = 0');

    if (consulta.tesisId) qb.andWhere('t.id = :tesisId', { tesisId: consulta.tesisId });
    if (consulta.juradoId) {
      qb.andWhere(
        `EXISTS (
           SELECT 1 FROM miembros_jurado filtro_mj
            WHERE filtro_mj.tesis_id = t.id AND filtro_mj.jurado_id = :juradoId
         )`,
        { juradoId: consulta.juradoId },
      );
    }
    if (consulta.estado) qb.andWhere('d.estado = :estado', { estado: consulta.estado });
    if (consulta.desde) qb.andWhere('d.iniciaEn >= :desde', { desde: new Date(consulta.desde) });
    if (consulta.hasta) qb.andWhere('d.iniciaEn <= :hasta', { hasta: new Date(consulta.hasta) });
    if (consulta.cerrada !== undefined) {
      qb.andWhere(consulta.cerrada ? 'd.cerradaEn IS NOT NULL' : 'd.cerradaEn IS NULL');
    }

    return qb
      .orderBy('d.iniciaEn', 'ASC')
      .addOrderBy('d.id', 'ASC')
      .skip((consulta.pagina - 1) * consulta.limite)
      .take(consulta.limite)
      .getManyAndCount();
  }

  /** Defensas programadas en el rango, de las tesis a las que el rol del usuario tiene acceso. */
  programadasVisibles(usuario: Usuario, desde: Date, hasta: Date, limite: number): Promise<Defensa[]> {
    const qb = this.manager
      .getRepository(Defensa)
      .createQueryBuilder('d')
      .innerJoinAndSelect('d.tesis', 't')
      .innerJoinAndSelect('t.estudiante', 's')
      .where(`d.estado = 'programada'`)
      .andWhere('d.iniciaEn BETWEEN :desde AND :hasta', { desde, hasta });

    const comoJurado = 't.id IN (SELECT tesis_id FROM miembros_jurado WHERE jurado_id = :usuarioId)';
    if (usuario.rol === 'universitario') qb.andWhere('t.estudianteId = :usuarioId', { usuarioId: usuario.id });
    else if (usuario.rol === 'docente') {
      qb.andWhere(`(t.id IN (SELECT tesis_id FROM tesis_tutores WHERE tutor_id = :usuarioId) OR ${comoJurado})`, {
        usuarioId: usuario.id,
      });
    } else if (usuario.rol === 'jurado') qb.andWhere(comoJurado, { usuarioId: usuario.id });
    else if (usuario.rol !== 'administrador') return Promise.resolve([]);

    return qb.orderBy('d.iniciaEn', 'ASC').take(limite).getMany();
  }

  /** Defensa con tesis, estudiante, tutores, jurado y quien la programó, o `null`. */
  buscarCompleta(id: string): Promise<Defensa | null> {
    return this.manager.findOne(Defensa, { where: { id }, relations: RELACIONES });
  }

  /** Defensa sin relaciones, o `null`. */
  buscarSimple(id: string): Promise<Defensa | null> {
    return this.manager.findOneBy(Defensa, { id });
  }

  existeParaTesis(tesisId: string): Promise<boolean> {
    return this.manager.existsBy(Defensa, { tesisId });
  }

  // ── Escritura ────────────────────────────────────────────────

  crear(datos: Partial<Defensa>): Promise<Defensa> {
    return this.manager.save(this.manager.create(Defensa, datos));
  }

  guardar(defensa: Defensa): Promise<Defensa> {
    return this.manager.save(defensa);
  }

  async eliminar(defensa: Defensa): Promise<void> {
    await this.manager.remove(defensa);
  }

  /** Toma la defensa con candado de escritura, o `null` si no existe. */
  bloquear(id: string): Promise<Defensa | null> {
    return this.manager.findOne(Defensa, { where: { id }, lock: { mode: 'pessimistic_write' } });
  }

  /** Candado global de programación: dos defensas no se cruzan por una carrera. */
  async bloquearProgramacion(): Promise<void> {
    await this.manager.query(`SELECT pg_advisory_xact_lock(hashtext('programacion-defensas'))`);
  }

  /** ¿Algún miembro del jurado de la tesis tiene otra defensa a menos de `DURACION_DEFENSA_MINUTOS`? */
  async hayChoqueJurado(tesisId: string, inicio: Date, exceptoId?: string): Promise<boolean> {
    const choque = await this.manager.query<{ id: string }[]>(
      `SELECT d.id FROM defensas d
         JOIN miembros_jurado otro ON otro.tesis_id = d.tesis_id
         JOIN miembros_jurado propio ON propio.jurado_id = otro.jurado_id AND propio.tesis_id = $1
        WHERE d.estado = 'programada'
          AND d.tesis_id <> $1
          AND ($3::uuid IS NULL OR d.id <> $3)
          AND d.inicia_en > $2::timestamptz - make_interval(mins => $4)
          AND d.inicia_en < $2::timestamptz + make_interval(mins => $4)
        LIMIT 1`,
      [tesisId, inicio, exceptoId ?? null, DURACION_DEFENSA_MINUTOS],
    );
    return choque.length > 0;
  }
}
