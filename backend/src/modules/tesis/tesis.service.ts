import { DataSource, EntityManager, Repository } from 'typeorm';
import type { AppConfig } from '../../config/env.js';
import { BadRequestError, ConflictError, ForbiddenError, NotFoundError } from '../../core/http/errors.js';
import {
  ESTADOS_ASESOR,
  ESTADOS_POST_JURADO,
  ROLES_JURADO,
  ROLES_TUTOR,
  type RolTutor,
} from '../../theses/thesis.constants.js';
import { TesisTutor } from '../../theses/thesis-tutor.entity.js';
import { Tesis } from '../../theses/thesis.entity.js';
import type { User } from '../../users/user.entity.js';
import type {
  ActualizarTesisDto,
  AsignacionTutorDto,
  ConsultaTesis,
  CrearTesisDto,
} from './dto/tesis.dto.js';

const VIOLACION_UNICA_POSTGRES = '23505';
const esViolacionUnica = (error: unknown) => (error as { code?: string }).code === VIOLACION_UNICA_POSTGRES;

export const RELACIONES = {
  estudiante: true,
  tutores: { tutor: true },
  jurado: { jurado: true },
  informes: true,
} as const;

/** Lo que la API expone de una tesis (sin datos internos de la base). */
export function aVista(tesis: Tesis) {
  const orden = (rol: RolTutor) => ROLES_TUTOR.indexOf(rol);
  const ultimo = [...tesis.informes].sort((a, b) => b.version - a.version)[0];
  return {
    id: tesis.id,
    codigo: tesis.codigo,
    titulo: tesis.titulo,
    linea: tesis.linea,
    modalidad: tesis.modalidad,
    estado: tesis.estado,
    periodo: tesis.periodo,
    creadoEn: tesis.createdAt,
    actualizadoEn: tesis.updatedAt,
    /** Última versión del informe final, o `null` si el estudiante aún no sube ninguna. */
    informe: ultimo
      ? { id: ultimo.id, version: ultimo.version, nombreOriginal: ultimo.originalName, enviadoEn: ultimo.createdAt }
      : null,
    estudiante: {
      id: tesis.estudiante.id,
      nombre: tesis.estudiante.name,
      correo: tesis.estudiante.email,
      codigoEstudiante: tesis.estudiante.studentCode,
    },
    tutores: [...tesis.tutores]
      .sort((a, b) => orden(a.rol) - orden(b.rol))
      .map((vinculo) => ({
        id: vinculo.tutor.id,
        nombre: vinculo.tutor.name,
        correo: vinculo.tutor.email,
        area: vinculo.tutor.area,
        rol: vinculo.rol,
      })),
    jurado: [...tesis.jurado]
      .sort((a, b) => ROLES_JURADO.indexOf(a.rol) - ROLES_JURADO.indexOf(b.rol))
      .map((vinculo) => ({
        id: vinculo.jurado.id,
        nombre: vinculo.jurado.name,
        correo: vinculo.jurado.email,
        area: vinculo.jurado.area,
        rol: vinculo.rol,
      })),
  };
}

/** Lógica de tesis: listado por rol, alta, edición, tutores y carga de asesores. */
export class TesisService {
  constructor(
    private readonly repositorioTesis: Repository<Tesis>,
    private readonly repositorioTutores: Repository<TesisTutor>,
    private readonly repositorioUsuarios: Repository<User>,
    private readonly db: DataSource,
    private readonly config: AppConfig,
  ) {}

  // ── Lectura ──────────────────────────────────────────────────

  /** Lista paginada, limitada a lo que el usuario puede ver según su rol. */
  async listar(usuario: User, consulta: ConsultaTesis) {
    const qb = this.repositorioTesis
      .createQueryBuilder('t')
      .innerJoinAndSelect('t.estudiante', 's')
      .leftJoinAndSelect('t.tutores', 'tt')
      .leftJoinAndSelect('tt.tutor', 'tu')
      .leftJoinAndSelect('t.jurado', 'jm')
      .leftJoinAndSelect('jm.jurado', 'ju')
      .leftJoinAndSelect('t.informes', 'rp');

    // Un docente ve las tesis que asesora y también aquellas donde fue designado jurado.
    const comoJurado = 't.id IN (SELECT thesis_id FROM jury_members WHERE juror_id = :uid)';
    if (usuario.role === 'universitario') qb.andWhere('t.estudianteId = :uid', { uid: usuario.id });
    else if (usuario.role === 'docente') {
      qb.andWhere(`(t.id IN (SELECT thesis_id FROM thesis_tutors WHERE tutor_id = :uid) OR ${comoJurado})`, {
        uid: usuario.id,
      });
    } else if (usuario.role === 'jurado') qb.andWhere(comoJurado, { uid: usuario.id });
    else if (usuario.role !== 'administrador') qb.andWhere('1 = 0');

    const tieneAsesor = `EXISTS (SELECT 1 FROM thesis_tutors x WHERE x.thesis_id = t.id AND x.role = 'asesor')`;
    if (consulta.sinAsesor !== undefined) {
      qb.andWhere(consulta.sinAsesor ? `NOT ${tieneAsesor}` : tieneAsesor);
    }
    const tieneJurado = 'EXISTS (SELECT 1 FROM jury_members x WHERE x.thesis_id = t.id)';
    if (consulta.sinJurado !== undefined) qb.andWhere(consulta.sinJurado ? `NOT ${tieneJurado}` : tieneJurado);

    if (consulta.estado) qb.andWhere('t.estado = :estado', { estado: consulta.estado });
    if (consulta.q) {
      const patron = `%${consulta.q.replace(/[\\%_]/g, '\\$&')}%`;
      qb.andWhere('(t.titulo ILIKE :patron OR t.codigo ILIKE :patron OR s.name ILIKE :patron)', { patron });
    }

    const [filas, total] = await qb
      .orderBy('t.createdAt', 'DESC')
      .skip((consulta.pagina - 1) * consulta.limite)
      .take(consulta.limite)
      .getManyAndCount();

    return { data: filas.map(aVista), total, page: consulta.pagina, limit: consulta.limite };
  }

  async miTesis(usuario: User) {
    const tesis = await this.repositorioTesis.findOne({
      where: { estudianteId: usuario.id },
      relations: RELACIONES,
    });
    if (!tesis) throw new NotFoundError('Aún no tienes una tesis registrada');
    return aVista(tesis);
  }

  async obtener(usuario: User, id: string) {
    const tesis = await this.cargar(id);
    this.verificarPuedeVer(usuario, tesis);
    return aVista(tesis);
  }

  /** Carga la tesis comprobando que el usuario tiene acceso a ella (404 si no existe, 403 si no es suya). */
  async acceder(usuario: User, id: string): Promise<Tesis> {
    const tesis = await this.cargar(id);
    this.verificarPuedeVer(usuario, tesis);
    return tesis;
  }

  private async cargar(id: string) {
    const tesis = await this.repositorioTesis.findOne({ where: { id }, relations: RELACIONES });
    if (!tesis) throw new NotFoundError('Tesis no encontrada');
    return tesis;
  }

  private verificarPuedeVer(usuario: User, tesis: Tesis) {
    const permitido =
      usuario.role === 'administrador' ||
      (usuario.role === 'universitario' && tesis.estudianteId === usuario.id) ||
      (['docente', 'jurado'].includes(usuario.role) &&
        tesis.jurado.some((vinculo) => vinculo.juradoId === usuario.id)) ||
      (usuario.role === 'docente' && tesis.tutores.some((vinculo) => vinculo.tutorId === usuario.id));
    if (!permitido) throw new ForbiddenError('No tienes acceso a esta tesis');
  }

  // ── Escritura ────────────────────────────────────────────────

  async crear(dto: CrearTesisDto) {
    const estudiante = await this.repositorioUsuarios.findOneBy({ id: dto.estudianteId });
    if (!estudiante || estudiante.role !== 'universitario') {
      throw new BadRequestError('El estudiante no existe o no tiene rol universitario');
    }
    if (await this.repositorioTesis.existsBy({ estudianteId: estudiante.id })) {
      throw new ConflictError('Este estudiante ya tiene una tesis registrada');
    }

    const asignaciones = dto.tutores ?? [];
    await this.verificarAsignacionesValidas(asignaciones);

    try {
      const id = await this.db.transaction(async (tx) => {
        const [{ n }] = await tx.query<{ n: string }[]>(`SELECT nextval('thesis_code_seq') AS n`);
        const tesis = tx.create(Tesis, {
          codigo: `EXP-${new Date().getFullYear()}-${n.padStart(4, '0')}`,
          titulo: dto.titulo.trim(),
          linea: dto.linea.trim(),
          modalidad: dto.modalidad,
          periodo: dto.periodo,
          estudianteId: estudiante.id,
        });
        await tx.save(tesis);
        for (const asignacion of asignaciones) {
          if (asignacion.rol === 'asesor') await this.bloquearYComprobarCupo(tx, asignacion.tutorId);
          await tx.save(
            tx.create(TesisTutor, {
              tesisId: tesis.id,
              tutorId: asignacion.tutorId,
              rol: asignacion.rol,
            }),
          );
        }
        return tesis.id;
      });
      return aVista(await this.cargar(id));
    } catch (error) {
      if (esViolacionUnica(error)) throw new ConflictError('Este estudiante ya tiene una tesis registrada');
      throw error;
    }
  }

  /**
   * Coordinación (administrador) edita cualquier campo. El asesor de la tesis solo puede
   * mover el estado dentro de `ESTADOS_ASESOR`.
   */
  async actualizar(usuario: User, id: string, dto: ActualizarTesisDto) {
    const tesis = await this.cargar(id);

    if (usuario.role !== 'administrador') {
      const esAsesor = tesis.tutores.some(
        (vinculo) => vinculo.tutorId === usuario.id && vinculo.rol === 'asesor',
      );
      if (!esAsesor) throw new ForbiddenError('Solo el asesor de la tesis puede actualizarla');

      if (dto.estado && ESTADOS_POST_JURADO.includes(tesis.estado)) {
        throw new ForbiddenError('La tesis ya pasó a jurado: el estado lo decide coordinación');
      }

      const { estado, ...otros } = dto;
      if (Object.values(otros).some((valor) => valor !== undefined)) {
        throw new ForbiddenError('El asesor solo puede cambiar el estado de la tesis');
      }
      if (estado && !ESTADOS_ASESOR.includes(estado)) {
        throw new ForbiddenError(`El asesor solo puede fijar: ${ESTADOS_ASESOR.join(', ')}`);
      }
    }

    const { titulo, linea, modalidad, estado } = dto;
    if (titulo !== undefined) tesis.titulo = titulo.trim();
    if (linea !== undefined) tesis.linea = linea.trim();
    if (modalidad !== undefined) tesis.modalidad = modalidad;
    if (estado !== undefined) tesis.estado = estado;
    await this.repositorioTesis.save(tesis);
    return aVista(await this.cargar(id));
  }

  async asignarTutor(tesisId: string, tutorId: string, rol: RolTutor) {
    await this.cargar(tesisId);
    await this.verificarAsignacionesValidas([{ tutorId, rol }]);

    try {
      await this.db.transaction(async (tx) => {
        if (rol === 'asesor') await this.bloquearYComprobarCupo(tx, tutorId, tesisId);
        const existente = await tx.findOneBy(TesisTutor, { tesisId, tutorId });
        if (existente) {
          existente.rol = rol;
          await tx.save(existente);
        } else {
          await tx.save(tx.create(TesisTutor, { tesisId, tutorId, rol }));
        }
      });
    } catch (error) {
      if (esViolacionUnica(error)) throw new ConflictError('La tesis ya tiene un asesor');
      throw error;
    }
    return aVista(await this.cargar(tesisId));
  }

  async quitarTutor(tesisId: string, tutorId: string) {
    const tutor = await this.repositorioTutores.findOneBy({ tesisId, tutorId });
    if (!tutor) throw new NotFoundError('Ese tutor no está asignado a la tesis');
    await this.repositorioTutores.remove(tutor);
  }

  /** Tesis que un docente asesora como asesor principal. */
  private cargaAsesor(manager: EntityManager, tutorId: string, tesisExcluidaId?: string) {
    const qb = manager
      .createQueryBuilder(TesisTutor, 'tt')
      .where(`tt.tutorId = :tutorId AND tt.rol = 'asesor'`, { tutorId });
    if (tesisExcluidaId) qb.andWhere('tt.tesisId != :tesisExcluidaId', { tesisExcluidaId });
    return qb.getCount();
  }

  /**
   * Comprueba el cupo del asesor. Toma un candado por docente durante la transacción, para que
   * dos asignaciones simultáneas no superen el cupo.
   */
  private async bloquearYComprobarCupo(tx: EntityManager, tutorId: string, tesisExcluidaId?: string) {
    await tx.query('SELECT pg_advisory_xact_lock(hashtext($1))', [`advisor:${tutorId}`]);
    const capacidad = this.config.ADVISOR_CAPACITY;
    if ((await this.cargaAsesor(tx, tutorId, tesisExcluidaId)) >= capacidad) {
      throw new ConflictError(`Este docente ya asesora el máximo de ${capacidad} tesis`);
    }
  }

  /** Carga de cada docente activo como asesor, con su cupo. */
  async cargaAsesores() {
    const capacidad = this.config.ADVISOR_CAPACITY;
    const filas = await this.repositorioUsuarios
      .createQueryBuilder('u')
      .leftJoin(TesisTutor, 'tt', `tt.tutorId = u.id AND tt.rol = 'asesor'`)
      .select('u.id', 'id')
      .addSelect('u.name', 'name')
      .addSelect('u.area', 'area')
      .addSelect('count(tt.id)::int', 'load')
      .where(`u.role = 'docente' AND u.active = true`)
      .groupBy('u.id')
      .orderBy('count(tt.id)', 'DESC')
      .addOrderBy('u.name', 'ASC')
      .getRawMany<{ id: string; name: string; area: string | null; load: number }>();
    return {
      capacidad,
      datos: filas.map((fila) => ({
        id: fila.id,
        nombre: fila.name,
        area: fila.area,
        carga: fila.load,
        capacidad,
        lleno: fila.load >= capacidad,
      })),
    };
  }

  /** Cada tutor debe ser un docente activo, sin repetirse, y como máximo un asesor. */
  private async verificarAsignacionesValidas(asignaciones: AsignacionTutorDto[]) {
    if (!asignaciones.length) return;

    const ids = asignaciones.map((asignacion) => asignacion.tutorId);
    if (new Set(ids).size !== ids.length) throw new BadRequestError('Hay tutores repetidos');
    if (asignaciones.filter((asignacion) => asignacion.rol === 'asesor').length > 1) {
      throw new BadRequestError('Solo puede haber un asesor');
    }

    const encontrados = await this.repositorioUsuarios.findBy(ids.map((id) => ({ id })));
    for (const id of ids) {
      const tutor = encontrados.find((usuario) => usuario.id === id);
      if (!tutor || tutor.role !== 'docente' || !tutor.active) {
        throw new BadRequestError(`El usuario ${id} no es un docente activo`);
      }
    }
  }
}
