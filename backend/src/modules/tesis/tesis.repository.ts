import { DataSource, EntityManager, In } from 'typeorm';
import { PeriodoAcademico } from '../catalogos/periodo-academico.entity.js';
import { Usuario } from '../usuarios/usuario.entity.js';
import { AsesoriaEstudiante } from '../usuarios/asesoria-estudiante.entity.js';
import type { RolTutor } from './constantes.js';
import type { ConsultaTesis } from './dto/tesis.dto.js';
import { MiembroJurado } from './miembro-jurado.entity.js';
import { TesisTutor } from './tesis-tutor.entity.js';
import { Tesis } from './tesis.entity.js';

/** Relaciones que acompañan a una tesis en cualquier lectura de la API. */
const RELACIONES = {
  estudiante: true,
  tutores: { tutor: true },
  jurado: { jurado: true },
  documentos: true,
} as const;

export interface DatosNuevaTesis {
  titulo: string;
  descripcion?: string;
  estado?: Tesis['estado'];
  linea: string;
  modalidad: Tesis['modalidad'];
  periodo: string;
  estudianteId: string;
}

export interface FilaCargaAsesor {
  id: string;
  nombre: string;
  area: string | null;
  carga: number;
  reservadas: number;
}

/**
 * Acceso a datos del módulo de tesis: tesis, tutores, jurado y tutores reservados.
 * Es la única capa que habla con TypeORM; las reglas de negocio viven en los servicios.
 */
export class TesisRepository {
  constructor(
    private readonly db: DataSource,
    private readonly manager: EntityManager = db.manager,
  ) {}

  /** Ejecuta `trabajo` en una transacción; recibe un repositorio ligado a ella. */
  transaccion<T>(trabajo: (repo: TesisRepository) => Promise<T>): Promise<T> {
    return this.db.transaction((tx) => trabajo(new TesisRepository(this.db, tx)));
  }

  // ── Tesis ────────────────────────────────────────────────────

  /** Lista paginada con los filtros de la consulta, limitada a lo que el rol del usuario puede ver. */
  listarVisibles(usuario: Usuario, consulta: ConsultaTesis): Promise<[Tesis[], number]> {
    const qb = this.manager
      .getRepository(Tesis)
      .createQueryBuilder('t')
      .innerJoinAndSelect('t.estudiante', 's')
      .leftJoinAndSelect('t.tutores', 'tt')
      .leftJoinAndSelect('tt.tutor', 'tu')
      .leftJoinAndSelect('t.jurado', 'jm')
      .leftJoinAndSelect('jm.jurado', 'ju')
      .leftJoinAndSelect('t.documentos', 'td');

    // Un docente ve las tesis que asesora y también aquellas donde fue designado jurado.
    const comoJurado = 't.id IN (SELECT tesis_id FROM miembros_jurado WHERE jurado_id = :usuarioId)';
    if (usuario.rol === 'universitario') qb.andWhere('t.estudianteId = :usuarioId', { usuarioId: usuario.id });
    else if (usuario.rol === 'docente') {
      qb.andWhere(`(t.id IN (SELECT tesis_id FROM tesis_tutores WHERE tutor_id = :usuarioId) OR ${comoJurado})`, {
        usuarioId: usuario.id,
      });
    } else if (usuario.rol === 'jurado') qb.andWhere(comoJurado, { usuarioId: usuario.id });
    else if (usuario.rol !== 'administrador') qb.andWhere('1 = 0');

    const tieneAsesor = `EXISTS (SELECT 1 FROM tesis_tutores x WHERE x.tesis_id = t.id AND x.rol = 'asesor')`;
    if (consulta.sinAsesor !== undefined) {
      qb.andWhere(consulta.sinAsesor ? `NOT ${tieneAsesor}` : tieneAsesor);
    }
    const tieneJurado = 'EXISTS (SELECT 1 FROM miembros_jurado x WHERE x.tesis_id = t.id)';
    if (consulta.sinJurado !== undefined) qb.andWhere(consulta.sinJurado ? `NOT ${tieneJurado}` : tieneJurado);

    if (consulta.estado) qb.andWhere('t.estado = :estado', { estado: consulta.estado });
    if (consulta.q) {
      const patron = `%${consulta.q.replace(/[\\%_]/g, '\\$&')}%`;
      qb.andWhere('(t.titulo ILIKE :patron OR t.codigo ILIKE :patron OR s.nombre ILIKE :patron)', { patron });
    }

    return qb
      .orderBy('t.creadoEn', 'DESC')
      .skip((consulta.pagina - 1) * consulta.limite)
      .take(consulta.limite)
      .getManyAndCount();
  }

  /** Tesis con todas sus relaciones, o `null`. */
  buscarPorId(id: string): Promise<Tesis | null> {
    return this.manager.findOne(Tesis, { where: { id }, relations: RELACIONES });
  }

  /** Tesis (con relaciones) de un estudiante, o `null`. */
  buscarPorEstudiante(estudianteId: string): Promise<Tesis | null> {
    return this.manager.findOne(Tesis, { where: { estudianteId }, relations: RELACIONES });
  }

  /** Tesis de un estudiante sin relaciones, o `null`. */
  buscarPorEstudianteSimple(estudianteId: string): Promise<Tesis | null> {
    return this.manager.findOneBy(Tesis, { estudianteId });
  }

  /** Cuántas de estas tesis existen. */
  contarPorIds(ids: string[]): Promise<number> {
    return this.manager.countBy(Tesis, { id: In(ids) });
  }

  /** Membresías de jurado del usuario, con la tesis y su estudiante. */
  membresiasDe(juradoId: string): Promise<MiembroJurado[]> {
    return this.manager.find(MiembroJurado, { where: { juradoId }, relations: { tesis: { estudiante: true } } });
  }

  /** Cuántas tesis usan una línea de investigación (la tesis guarda el nombre, no el id). */
  contarPorLinea(nombre: string): Promise<number> {
    return this.manager
      .getRepository(Tesis)
      .createQueryBuilder('t')
      .where('lower(btrim(t.linea)) = lower(btrim(:nombre))', { nombre })
      .getCount();
  }

  /** Cantidad de tesis por línea, indexada por el nombre en minúsculas. */
  async contarPorLineaAgrupado(): Promise<Map<string, number>> {
    const conteos: { linea: string; n: number }[] = await this.manager
      .getRepository(Tesis)
      .createQueryBuilder('t')
      .select('lower(btrim(t.linea))', 'linea')
      .addSelect('count(*)::int', 'n')
      .groupBy('lower(btrim(t.linea))')
      .getRawMany();
    return new Map(conteos.map((conteo) => [conteo.linea, conteo.n]));
  }

  /** Cambia el nombre de la línea en todas las tesis que la usan. */
  async renombrarLinea(anterior: string, nuevo: string): Promise<void> {
    await this.manager
      .createQueryBuilder()
      .update(Tesis)
      .set({ linea: nuevo })
      .where('lower(btrim(linea)) = lower(btrim(:anterior))', { anterior })
      .execute();
  }

  existePorId(id: string): Promise<boolean> {
    return this.manager.existsBy(Tesis, { id });
  }

  existePorEstudiante(estudianteId: string): Promise<boolean> {
    return this.manager.existsBy(Tesis, { estudianteId });
  }

  /** Crea la tesis con el siguiente código correlativo del año (`EXP-AAAA-NNNN`). */
  async crear(datos: DatosNuevaTesis): Promise<Tesis> {
    const [{ n }] = await this.manager.query<{ n: string }[]>(`SELECT nextval('codigo_tesis_seq') AS n`);
    const tesis = this.manager.create(Tesis, {
      codigo: `EXP-${new Date().getFullYear()}-${n.padStart(4, '0')}`,
      ...datos,
    });
    return this.manager.save(tesis);
  }

  guardar(tesis: Tesis): Promise<Tesis> {
    return this.manager.save(tesis);
  }

  /** Nombre del periodo académico vigente, o `null` si el catálogo no marca ninguno. */
  async periodoVigente(): Promise<string | null> {
    const periodo = await this.manager.findOne(PeriodoAcademico, { where: { vigente: true } });
    return periodo?.codigo ?? null;
  }

  /** Toma la tesis con candado de escritura (dos designaciones simultáneas no se mezclan). */
  bloquearTesis(id: string): Promise<Tesis | null> {
    return this.manager.findOne(Tesis, { where: { id }, lock: { mode: 'pessimistic_write' } });
  }

  // ── Tutores de la tesis ──────────────────────────────────────

  listarTutores(tesisId: string): Promise<TesisTutor[]> {
    return this.manager.find(TesisTutor, { where: { tesisId }, relations: { tutor: true } });
  }

  /** Alta de un vínculo tutor-tesis (falla por unicidad si ya existe). */
  async agregarTutor(tesisId: string, tutorId: string, rol: RolTutor): Promise<void> {
    await this.manager.save(this.manager.create(TesisTutor, { tesisId, tutorId, rol }));
  }

  /** Crea el vínculo o, si ya existía, le cambia el rol. */
  async fijarTutor(tesisId: string, tutorId: string, rol: RolTutor): Promise<void> {
    const existente = await this.manager.findOneBy(TesisTutor, { tesisId, tutorId });
    if (existente) {
      existente.rol = rol;
      await this.manager.save(existente);
    } else {
      await this.agregarTutor(tesisId, tutorId, rol);
    }
  }

  /** Quita el vínculo; devuelve `false` si no existía. */
  async quitarTutor(tesisId: string, tutorId: string): Promise<boolean> {
    const vinculo = await this.manager.findOneBy(TesisTutor, { tesisId, tutorId });
    if (!vinculo) return false;
    await this.manager.remove(vinculo);
    return true;
  }

  /** ¿Este usuario es tutor (con cualquier rol) de la tesis? */
  esTutor(tesisId: string, tutorId: string): Promise<boolean> {
    return this.manager.existsBy(TesisTutor, { tesisId, tutorId });
  }

  /** En cuántas de estas tesis es tutor el usuario. */
  contarTutoriasEn(tutorId: string, tesisIds: string[]): Promise<number> {
    return this.manager.countBy(TesisTutor, { tutorId, tesisId: In(tesisIds) });
  }

  /** ¿Alguno de estos usuarios es tutor de la tesis? */
  hayTutoresEntre(tesisId: string, usuarioIds: string[]): Promise<boolean> {
    return this.manager.existsBy(
      TesisTutor,
      usuarioIds.map((tutorId) => ({ tesisId, tutorId })),
    );
  }

  // ── Tutores reservados (estudiantes aún sin tesis) ───────────

  listarReservados(estudianteId: string, conTutor = false): Promise<AsesoriaEstudiante[]> {
    return this.manager.find(AsesoriaEstudiante, {
      where: { estudianteId },
      ...(conTutor ? { relations: { tutor: true } } : {}),
    });
  }

  /** Crea la reserva o, si ya existía, le cambia el rol. */
  async fijarReservado(estudianteId: string, tutorId: string, rol: RolTutor): Promise<void> {
    const existente = await this.manager.findOneBy(AsesoriaEstudiante, { estudianteId, tutorId });
    if (existente) {
      existente.rol = rol;
      await this.manager.save(existente);
    } else {
      await this.manager.save(this.manager.create(AsesoriaEstudiante, { estudianteId, tutorId, rol }));
    }
  }

  /** Borra las reservas del estudiante; con `rol`, solo las de ese rol. */
  async eliminarReservados(estudianteId: string, rol?: RolTutor): Promise<void> {
    await this.manager.delete(AsesoriaEstudiante, rol ? { estudianteId, rol } : { estudianteId });
  }

  /** Quita una reserva; devuelve `false` si no existía. */
  async quitarReservado(estudianteId: string, tutorId: string): Promise<boolean> {
    const fila = await this.manager.findOneBy(AsesoriaEstudiante, { estudianteId, tutorId });
    if (!fila) return false;
    await this.manager.remove(fila);
    return true;
  }

  // ── Carga de asesores ────────────────────────────────────────

  /** Candado por docente durante la transacción: dos asignaciones simultáneas no superan el cupo. */
  async bloquearAsesor(tutorId: string): Promise<void> {
    await this.manager.query('SELECT pg_advisory_xact_lock(hashtext($1))', [`asesor:${tutorId}`]);
  }

  /** Tesis (y reservas) que un docente asesora como asesor principal, con exclusiones opcionales. */
  async contarCargaAsesor(tutorId: string, tesisExcluidaId?: string, estudianteExcluidoId?: string): Promise<number> {
    const parametros: unknown[] = [tutorId];
    let tesis = '';
    if (tesisExcluidaId) {
      parametros.push(tesisExcluidaId);
      tesis = `AND tesis_id <> $${parametros.length}`;
    }
    let estudiante = '';
    if (estudianteExcluidoId) {
      parametros.push(estudianteExcluidoId);
      estudiante = `AND estudiante_id <> $${parametros.length}`;
    }
    const filas = await this.manager.query<{ n: number }[]>(
      `SELECT (
         (SELECT count(*)::int FROM tesis_tutores WHERE tutor_id = $1 AND rol = 'asesor' ${tesis}) +
         (SELECT count(*)::int FROM asesorias_estudiante WHERE tutor_id = $1 AND rol = 'asesor' ${estudiante})
       ) AS n`,
      parametros,
    );
    return filas[0]?.n ?? 0;
  }

  /** Cuántas tesis asesora cada docente como asesor principal, indexado por id del docente. */
  async cargaPorAsesor(): Promise<Map<string, number>> {
    const cargas = await this.manager
      .getRepository(TesisTutor)
      .createQueryBuilder('tt')
      .select('tt.tutorId', 'tutorId')
      .addSelect('count(*)::int', 'n')
      .where(`tt.rol = 'asesor'`)
      .groupBy('tt.tutorId')
      .getRawMany<{ tutorId: string; n: number }>();
    return new Map(cargas.map((c) => [c.tutorId, c.n]));
  }

  /** Carga (tesis y reservas) de cada docente activo como asesor. */
  cargaDeAsesores(): Promise<FilaCargaAsesor[]> {
    return this.manager
      .getRepository(Usuario)
      .createQueryBuilder('u')
      .leftJoin(TesisTutor, 'tt', `tt.tutorId = u.id AND tt.rol = 'asesor'`)
      .select('u.id', 'id')
      .addSelect('u.nombre', 'nombre')
      .addSelect('u.area', 'area')
      .addSelect('count(tt.id)::int', 'carga')
      .addSelect(
        `(SELECT count(*)::int FROM asesorias_estudiante sa WHERE sa.tutor_id = u.id AND sa.rol = 'asesor')`,
        'reservadas',
      )
      .where(`(u.rol = 'docente' OR 'docente' = ANY(u.rolesExtra)) AND u.activo = true`)
      .groupBy('u.id')
      .orderBy('count(tt.id)', 'DESC')
      .addOrderBy('u.nombre', 'ASC')
      .getRawMany<FilaCargaAsesor>();
  }

  // ── Jurado ───────────────────────────────────────────────────

  /** Miembros del jurado de la tesis (sin cargar el usuario). */
  listarJurado(tesisId: string): Promise<MiembroJurado[]> {
    return this.manager.findBy(MiembroJurado, { tesisId });
  }

  /** ¿Este usuario es miembro del jurado de la tesis? */
  esMiembroJurado(tesisId: string, juradoId: string): Promise<boolean> {
    return this.manager.existsBy(MiembroJurado, { tesisId, juradoId });
  }

  hayJurado(tesisId: string): Promise<boolean> {
    return this.manager.existsBy(MiembroJurado, { tesisId });
  }

  async quitarJurado(tesisId: string): Promise<void> {
    await this.manager.remove(await this.manager.findBy(MiembroJurado, { tesisId }));
  }

  /** Reemplaza el jurado completo de la tesis. */
  async reemplazarJurado(tesisId: string, juradoIds: string[]): Promise<void> {
    await this.quitarJurado(tesisId);
    for (const juradoId of juradoIds) {
      await this.manager.save(this.manager.create(MiembroJurado, { tesisId, juradoId }));
    }
  }
}
