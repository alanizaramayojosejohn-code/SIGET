import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { ConfigService } from '@nestjs/config';
import { DataSource, EntityManager, Repository } from 'typeorm';
import { User } from '../users/user.entity.js';
import type { ActualizarTesisDto, AsignacionTutorDto, ConsultaTesis, CrearTesisDto } from './dto/thesis.dto.js';
import {
  ESTADOS_ASESOR,
  ESTADOS_POST_JURADO,
  ROLES_JURADO,
  ROLES_TUTOR,
  type RolTutor,
} from './thesis.constants.js';
import { TesisTutor } from './thesis-tutor.entity.js';
import { Tesis } from './thesis.entity.js';

const POSTGRES_UNIQUE_VIOLATION = '23505';
const isUniqueViolation = (error: unknown) => (error as { code?: string }).code === POSTGRES_UNIQUE_VIOLATION;

export const RELACIONES = {
  estudiante: true,
  tutores: { tutor: true },
  jurado: { jurado: true },
  informes: true,
} as const;

/** Lo que la API expone de una tesis (sin datos internos de la base). */
export function aVista(t: Tesis) {
  const orden = (r: RolTutor) => ROLES_TUTOR.indexOf(r);
  const latest = [...t.informes].sort((a, b) => b.version - a.version)[0];
  return {
    id: t.id,
    codigo: t.codigo,
    titulo: t.titulo,
    linea: t.linea,
    modalidad: t.modalidad,
    estado: t.estado,
    periodo: t.periodo,
    creadoEn: t.createdAt,
    actualizadoEn: t.updatedAt,
    /** Última versión del informe final, o `null` si el estudiante aún no sube ninguna. */
    informe: latest
      ? { id: latest.id, version: latest.version, nombreOriginal: latest.originalName, enviadoEn: latest.createdAt }
      : null,
    estudiante: {
      id: t.estudiante.id,
      nombre: t.estudiante.name,
      correo: t.estudiante.email,
      codigoEstudiante: t.estudiante.studentCode,
    },
    tutores: [...t.tutores]
      .sort((a, b) => orden(a.rol) - orden(b.rol))
      .map((x) => ({
        id: x.tutor.id,
        nombre: x.tutor.name,
        correo: x.tutor.email,
        area: x.tutor.area,
        rol: x.rol,
      })),
    jurado: [...t.jurado]
      .sort((a, b) => ROLES_JURADO.indexOf(a.rol) - ROLES_JURADO.indexOf(b.rol))
      .map((x) => ({
        id: x.jurado.id,
        nombre: x.jurado.name,
        correo: x.jurado.email,
        area: x.jurado.area,
        rol: x.rol,
      })),
  };
}

@Injectable()
export class TesisService {
  constructor(
    @InjectRepository(Tesis) private readonly theses: Repository<Tesis>,
    @InjectRepository(TesisTutor) private readonly tutors: Repository<TesisTutor>,
    @InjectRepository(User) private readonly users: Repository<User>,
    private readonly db: DataSource,
    private readonly config: ConfigService,
  ) {}

  // ── Lectura ──────────────────────────────────────────────────

  /** Lista paginada, limitada a lo que el usuario puede ver según su rol. */
  async listar(user: User, query: ConsultaTesis) {
    const qb = this.theses
      .createQueryBuilder('t')
      .innerJoinAndSelect('t.estudiante', 's')
      .leftJoinAndSelect('t.tutores', 'tt')
      .leftJoinAndSelect('tt.tutor', 'tu')
      .leftJoinAndSelect('t.jurado', 'jm')
      .leftJoinAndSelect('jm.jurado', 'ju')
      .leftJoinAndSelect('t.informes', 'rp');

    // Un docente ve las tesis que asesora y también aquellas donde fue designado jurado.
    const asJuror = 't.id IN (SELECT thesis_id FROM jury_members WHERE juror_id = :uid)';
    if (user.role === 'universitario') qb.andWhere('t.estudianteId = :uid', { uid: user.id });
    else if (user.role === 'docente') {
      qb.andWhere(`(t.id IN (SELECT thesis_id FROM thesis_tutors WHERE tutor_id = :uid) OR ${asJuror})`, {
        uid: user.id,
      });
    } else if (user.role === 'jurado') qb.andWhere(asJuror, { uid: user.id });
    else if (user.role !== 'administrador') qb.andWhere('1 = 0');

    const hasAdvisor = `EXISTS (SELECT 1 FROM thesis_tutors x WHERE x.thesis_id = t.id AND x.role = 'asesor')`;
    if (query.sinAsesor !== undefined) {
      qb.andWhere(query.sinAsesor ? `NOT ${hasAdvisor}` : hasAdvisor);
    }
    const hasJury = 'EXISTS (SELECT 1 FROM jury_members x WHERE x.thesis_id = t.id)';
    if (query.sinJurado !== undefined) qb.andWhere(query.sinJurado ? `NOT ${hasJury}` : hasJury);

    if (query.estado) qb.andWhere('t.estado = :estado', { estado: query.estado });
    if (query.q) {
      const like = `%${query.q.replace(/[\\%_]/g, '\\$&')}%`;
      qb.andWhere('(t.titulo ILIKE :like OR t.codigo ILIKE :like OR s.name ILIKE :like)', { like });
    }

    const [rows, total] = await qb
      .orderBy('t.createdAt', 'DESC')
      .skip((query.pagina - 1) * query.limite)
      .take(query.limite)
      .getManyAndCount();

    return { data: rows.map(aVista), total, page: query.pagina, limit: query.limite };
  }

  async miTesis(user: User) {
    const thesis = await this.theses.findOne({ where: { estudianteId: user.id }, relations: RELACIONES });
    if (!thesis) throw new NotFoundException('Aún no tienes una tesis registrada');
    return aVista(thesis);
  }

  async obtener(user: User, id: string) {
    const thesis = await this.cargar(id);
    this.assertPuedeVer(user, thesis);
    return aVista(thesis);
  }

  /** Carga la tesis comprobando que el usuario tiene acceso a ella (404 si no existe, 403 si no es suya). */
  async acceder(user: User, id: string): Promise<Tesis> {
    const thesis = await this.cargar(id);
    this.assertPuedeVer(user, thesis);
    return thesis;
  }

  private async cargar(id: string) {
    const thesis = await this.theses.findOne({ where: { id }, relations: RELACIONES });
    if (!thesis) throw new NotFoundException('Tesis no encontrada');
    return thesis;
  }

  private assertPuedeVer(user: User, thesis: Tesis) {
    const allowed =
      user.role === 'administrador' ||
      (user.role === 'universitario' && thesis.estudianteId === user.id) ||
      (['docente', 'jurado'].includes(user.role) && thesis.jurado.some((j) => j.juradoId === user.id)) ||
      (user.role === 'docente' && thesis.tutores.some((t) => t.tutorId === user.id));
    if (!allowed) throw new ForbiddenException('No tienes acceso a esta tesis');
  }

  // ── Escritura ────────────────────────────────────────────────

  async crear(dto: CrearTesisDto) {
    const student = await this.users.findOneBy({ id: dto.estudianteId });
    if (!student || student.role !== 'universitario') {
      throw new BadRequestException('El estudiante no existe o no tiene rol universitario');
    }
    if (await this.theses.existsBy({ estudianteId: student.id })) {
      throw new ConflictException('Este estudiante ya tiene una tesis registrada');
    }

    const assignments = dto.tutores ?? [];
    await this.assertAsignacionesValidas(assignments);

    try {
      const id = await this.db.transaction(async (tx) => {
        const [{ n }] = await tx.query<{ n: string }[]>(`SELECT nextval('thesis_code_seq') AS n`);
        const thesis = tx.create(Tesis, {
          codigo: `EXP-${new Date().getFullYear()}-${n.padStart(4, '0')}`,
          titulo: dto.titulo.trim(),
          linea: dto.linea.trim(),
          modalidad: dto.modalidad,
          periodo: dto.periodo,
          estudianteId: student.id,
        });
        await tx.save(thesis);
        for (const a of assignments) {
          if (a.rol === 'asesor') await this.bloquearYComprobarCupo(tx, a.tutorId);
          await tx.save(tx.create(TesisTutor, { tesisId: thesis.id, tutorId: a.tutorId, rol: a.rol }));
        }
        return thesis.id;
      });
      return aVista(await this.cargar(id));
    } catch (error) {
      if (isUniqueViolation(error)) throw new ConflictException('Este estudiante ya tiene una tesis registrada');
      throw error;
    }
  }

  /**
   * Coordinación (administrador) edita cualquier campo. El asesor de la tesis solo puede
   * mover el estado dentro de `ESTADOS_ASESOR`.
   */
  async actualizar(user: User, id: string, dto: ActualizarTesisDto) {
    const thesis = await this.cargar(id);

    if (user.role !== 'administrador') {
      const isAsesor = thesis.tutores.some((t) => t.tutorId === user.id && t.rol === 'asesor');
      if (!isAsesor) throw new ForbiddenException('Solo el asesor de la tesis puede actualizarla');

      if (dto.estado && ESTADOS_POST_JURADO.includes(thesis.estado)) {
        throw new ForbiddenException('La tesis ya pasó a jurado: el estado lo decide coordinación');
      }

      const { estado, ...others } = dto;
      if (Object.values(others).some((v) => v !== undefined)) {
        throw new ForbiddenException('El asesor solo puede cambiar el estado de la tesis');
      }
      if (estado && !ESTADOS_ASESOR.includes(estado)) {
        throw new ForbiddenException(`El asesor solo puede fijar: ${ESTADOS_ASESOR.join(', ')}`);
      }
    }

    const { titulo, linea, modalidad, estado } = dto;
    if (titulo !== undefined) thesis.titulo = titulo.trim();
    if (linea !== undefined) thesis.linea = linea.trim();
    if (modalidad !== undefined) thesis.modalidad = modalidad;
    if (estado !== undefined) thesis.estado = estado;
    await this.theses.save(thesis);
    return aVista(await this.cargar(id));
  }

  async asignarTutor(tesisId: string, tutorId: string, rol: RolTutor) {
    await this.cargar(tesisId);
    await this.assertAsignacionesValidas([{ tutorId, rol }]);

    try {
      await this.db.transaction(async (tx) => {
        if (rol === 'asesor') await this.bloquearYComprobarCupo(tx, tutorId, tesisId);
        const existing = await tx.findOneBy(TesisTutor, { tesisId, tutorId });
        if (existing) {
          existing.rol = rol;
          await tx.save(existing);
        } else {
          await tx.save(tx.create(TesisTutor, { tesisId, tutorId, rol }));
        }
      });
    } catch (error) {
      if (isUniqueViolation(error)) throw new ConflictException('La tesis ya tiene un asesor');
      throw error;
    }
    return aVista(await this.cargar(tesisId));
  }

  async quitarTutor(tesisId: string, tutorId: string) {
    const tutor = await this.tutors.findOneBy({ tesisId, tutorId });
    if (!tutor) throw new NotFoundException('Ese tutor no está asignado a la tesis');
    await this.tutors.remove(tutor);
  }

  /** Tesis que un docente asesora como asesor principal. */
  private cargaAsesor(manager: EntityManager, tutorId: string, exceptThesisId?: string) {
    const qb = manager
      .createQueryBuilder(TesisTutor, 'tt')
      .where(`tt.tutorId = :tutorId AND tt.rol = 'asesor'`, { tutorId });
    if (exceptThesisId) qb.andWhere('tt.tesisId != :exceptThesisId', { exceptThesisId });
    return qb.getCount();
  }

  /**
   * Comprueba el cupo del asesor. Toma un candado por docente durante la transacción, para que
   * dos asignaciones simultáneas no superen el cupo.
   */
  private async bloquearYComprobarCupo(tx: EntityManager, tutorId: string, exceptThesisId?: string) {
    await tx.query('SELECT pg_advisory_xact_lock(hashtext($1))', [`advisor:${tutorId}`]);
    const capacity = this.config.get<number>('ADVISOR_CAPACITY')!;
    if ((await this.cargaAsesor(tx, tutorId, exceptThesisId)) >= capacity) {
      throw new ConflictException(`Este docente ya asesora el máximo de ${capacity} tesis`);
    }
  }

  /** Carga de cada docente activo como asesor, con su cupo. */
  async cargaAsesores() {
    const capacity = this.config.get<number>('ADVISOR_CAPACITY')!;
    const rows = await this.users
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
      capacidad: capacity,
      datos: rows.map((r) => ({
        id: r.id,
        nombre: r.name,
        area: r.area,
        carga: r.load,
        capacidad: capacity,
        lleno: r.load >= capacity,
      })),
    };
  }

  /** Cada tutor debe ser un docente activo, sin repetirse, y como máximo un asesor. */
  private async assertAsignacionesValidas(assignments: AsignacionTutorDto[]) {
    if (!assignments.length) return;

    const ids = assignments.map((a) => a.tutorId);
    if (new Set(ids).size !== ids.length) throw new BadRequestException('Hay tutores repetidos');
    if (assignments.filter((a) => a.rol === 'asesor').length > 1) {
      throw new BadRequestException('Solo puede haber un asesor');
    }

    const found = await this.users.findBy(ids.map((id) => ({ id })));
    for (const id of ids) {
      const tutor = found.find((u) => u.id === id);
      if (!tutor || tutor.role !== 'docente' || !tutor.active) {
        throw new BadRequestException(`El usuario ${id} no es un docente activo`);
      }
    }
  }
}
