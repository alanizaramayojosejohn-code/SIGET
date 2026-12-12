import { DataSource, EntityManager, Repository } from 'typeorm';
import { BadRequestError, ConflictError, ForbiddenError, NotFoundError } from '../../core/http/errors.js';
import { MiembroJurado } from '../tesis/miembro-jurado.entity.js';
import { ROLES_JURADO } from '../tesis/constantes.js';
import { Tesis } from '../tesis/tesis.entity.js';
import type { TesisService } from '../tesis/tesis.service.js';
import type { User } from '../usuarios/usuario.entity.js';
import {
  DURACION_DEFENSA_MINUTOS,
  MAX_REPROGRAMACIONES_DEFENSA,
  NOTA_APROBATORIA,
} from './constantes.js';
import type {
  ActualizarDefensaDto,
  CrearDefensaDto,
  ListarDefensasDto,
  NotaDefensaDto,
} from './dto/defensa.dto.js';
import { Defense } from './defensa.entity.js';
import { DefenseScore } from './puntaje-defensa.entity.js';
import { vistaDefensa } from './vistas.js';

const RELACIONES = {
  scheduler: true,
  scores: true,
  thesis: { estudiante: true, tutores: true, jurado: { jurado: true } },
} as const;

/** El jurado completo tiene tres miembros: presidente, secretario y vocal. */
const TAMANO_JURADO = ROLES_JURADO.length;

const redondear1 = (numero: number) => Math.round(numero * 10) / 10;

/** Programación, realización y acta de las defensas de tesis. */
export class DefensasService {
  constructor(
    private readonly defensas: Repository<Defense>,
    private readonly tesis: Repository<Tesis>,
    private readonly db: DataSource,
    private readonly servicioTesis: TesisService,
  ) {}

  // ── Consulta ─────────────────────────────────────────────────

  /** Defensas visibles según el rol: todas (administrador) o las de las tesis a las que tienes acceso. */
  async listar(usuario: User, consulta: ListarDefensasDto) {
    const qb = this.defensas
      .createQueryBuilder('d')
      .innerJoinAndSelect('d.thesis', 't')
      .innerJoinAndSelect('t.estudiante', 's')
      .leftJoinAndSelect('t.tutores', 'tt')
      .leftJoinAndSelect('t.jurado', 'jm')
      .leftJoinAndSelect('jm.jurado', 'ju')
      .leftJoinAndSelect('d.scores', 'ds')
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

    const [filas, total] = await qb
      .orderBy('d.startsAt', 'ASC')
      .addOrderBy('d.id', 'ASC')
      .skip((consulta.pagina - 1) * consulta.limite)
      .take(consulta.limite)
      .getManyAndCount();

    return {
      data: filas.map((defensa) => vistaDefensa(defensa, usuario)),
      total,
      page: consulta.pagina,
      limit: consulta.limite,
    };
  }

  async obtener(usuario: User, id: string) {
    const defensa = await this.cargar(id);
    await this.servicioTesis.acceder(usuario, defensa.thesisId);
    return vistaDefensa(defensa, usuario);
  }

  private async cargar(id: string): Promise<Defense> {
    const defensa = await this.defensas.findOne({ where: { id }, relations: RELACIONES });
    if (!defensa) throw new NotFoundError('Defensa no encontrada');
    return defensa;
  }

  // ── Programación (administrador) ─────────────────────────────

  async programar(administrador: User, dto: CrearDefensaDto) {
    const tesis = await this.tesis.findOne({ where: { id: dto.thesisId }, relations: { jurado: true } });
    if (!tesis) throw new BadRequestError('La tesis no existe');
    if (tesis.estado !== 'sustentacion') {
      throw new ConflictError('La tesis debe estar en estado «sustentacion» (informe aprobado por el jurado)');
    }
    if (tesis.jurado.length !== TAMANO_JURADO) throw new ConflictError('La tesis no tiene el jurado completo');

    // El proyecto debe haber sido aprobado por el jurado: no basta con el estado de la tesis.
    const proyecto = await this.db.query<{ status: string }[]>(
      `SELECT "status" FROM "thesis_documents" WHERE "thesis_id" = $1 AND "type" = 'proyecto' LIMIT 1`,
      [tesis.id],
    );
    if (proyecto[0]?.status !== 'aprobado_jurado') {
      throw new ConflictError('El proyecto debe estar aprobado por el jurado antes de programar la defensa');
    }

    const inicio = this.fechaFutura(dto.startsAt);

    const id = await this.db.transaction(async (tx) => {
      // Programar es poco frecuente: un candado global evita que dos defensas se crucen por una carrera.
      await tx.query(`SELECT pg_advisory_xact_lock(hashtext('defense-scheduling'))`);
      if (await tx.existsBy(Defense, { thesisId: tesis.id })) {
        throw new ConflictError('Esta tesis ya tiene una defensa programada');
      }
      await this.verificarChoqueJurado(tx, tesis.id, inicio);

      const guardada = await tx.save(
        tx.create(Defense, {
          thesisId: tesis.id,
          startsAt: inicio,
          mode: dto.mode,
          place: dto.place.trim(),
          note: dto.note?.trim() ?? '',
          scheduledBy: administrador.id,
        }),
      );
      return guardada.id;
    });
    return this.obtener(administrador, id);
  }

  async actualizar(administrador: User, id: string, dto: ActualizarDefensaDto) {
    const defensa = await this.cargar(id);
    if (defensa.status !== 'programada') throw new ConflictError('La defensa ya se realizó');

    await this.db.transaction(async (tx) => {
      await tx.query(`SELECT pg_advisory_xact_lock(hashtext('defense-scheduling'))`);
      const actual = await tx.findOne(Defense, { where: { id }, lock: { mode: 'pessimistic_write' } });
      if (!actual) throw new NotFoundError('Defensa no encontrada');
      if (actual.status !== 'programada') throw new ConflictError('La defensa ya se realizó');

      if (dto.startsAt !== undefined) {
        const nuevaFecha = this.fechaFutura(dto.startsAt);
        if (nuevaFecha.getTime() !== actual.startsAt.getTime()) {
          if (actual.rescheduleCount >= MAX_REPROGRAMACIONES_DEFENSA) {
            throw new ConflictError(
              `La defensa ya fue reprogramada ${MAX_REPROGRAMACIONES_DEFENSA} veces; no se puede cambiar la fecha otra vez`,
            );
          }
          actual.startsAt = nuevaFecha;
          actual.rescheduleCount += 1;
          await this.verificarChoqueJurado(tx, actual.thesisId, actual.startsAt, actual.id);
        }
      }
      if (dto.mode !== undefined) actual.mode = dto.mode;
      if (dto.place !== undefined) actual.place = dto.place.trim();
      if (dto.note !== undefined) actual.note = dto.note.trim();
      await tx.save(actual);
    });
    return this.obtener(administrador, id);
  }

  async eliminar(id: string) {
    const defensa = await this.defensas.findOneBy({ id });
    if (!defensa) throw new NotFoundError('Defensa no encontrada');
    if (defensa.status !== 'programada') throw new ConflictError('La defensa ya se realizó');
    await this.defensas.remove(defensa);
  }

  /**
   * Da la defensa por realizada. Lo hace coordinación o el presidente del jurado, y solo cuando ya
   * llegó la fecha. A partir de aquí el jurado puede registrar sus notas en el acta.
   */
  async realizar(usuario: User, id: string) {
    const defensa = await this.cargar(id);
    const esPresidente = defensa.thesis.jurado.some(
      (vinculo) => vinculo.juradoId === usuario.id && vinculo.rol === 'presidente',
    );
    if (usuario.role !== 'administrador' && !esPresidente) {
      throw new ForbiddenError('Solo coordinación o el presidente del jurado pueden dar la defensa por realizada');
    }

    await this.db.transaction(async (tx) => {
      const actual = await tx.findOne(Defense, { where: { id }, lock: { mode: 'pessimistic_write' } });
      if (!actual) throw new NotFoundError('Defensa no encontrada');
      if (actual.status !== 'programada') throw new ConflictError('La defensa ya se realizó');
      if (actual.startsAt.getTime() > Date.now()) {
        throw new ConflictError('Aún no llega la fecha de la defensa');
      }
      actual.status = 'realizada';
      actual.heldAt = new Date();
      await tx.save(actual);
    });
    return this.obtener(usuario, id);
  }

  // ── Acta ─────────────────────────────────────────────────────

  /**
   * Un miembro del jurado registra (o corrige) su nota de la defensa ya realizada, mientras el acta
   * siga abierta. Las notas son de 0 a 20, en pasos de 0,5.
   */
  async calificar(usuario: User, id: string, dto: NotaDefensaDto) {
    if (!Number.isInteger(dto.score * 2)) throw new BadRequestError('La nota debe ir en pasos de 0,5');

    await this.db.transaction(async (tx) => {
      // Bloquea la defensa: una nota no puede entrar mientras otro miembro cierra el acta.
      const defensa = await this.bloquearDefensa(tx, id);
      if (!(await tx.existsBy(MiembroJurado, { tesisId: defensa.thesisId, juradoId: usuario.id }))) {
        throw new ForbiddenError('Solo los miembros del jurado registran notas en el acta');
      }
      this.verificarActaAbierta(defensa);

      const observaciones = dto.observations?.trim();
      const existente = await tx.findOneBy(DefenseScore, { defenseId: id, jurorId: usuario.id });
      if (existente) {
        existente.score = dto.score;
        if (observaciones !== undefined) existente.observations = observaciones;
        await tx.save(existente);
      } else {
        await tx.save(
          tx.create(DefenseScore, {
            defenseId: id,
            jurorId: usuario.id,
            score: dto.score,
            observations: observaciones ?? '',
          }),
        );
      }
    });
    return this.obtener(usuario, id);
  }

  /**
   * Cierra el acta (un miembro del jurado o coordinación) cuando los tres miembros ya pusieron su nota:
   * la nota final es el promedio, y con 11 o más la tesis queda `aprobada`; si no, `desaprobada`.
   */
  async cerrar(usuario: User, id: string) {
    await this.db.transaction(async (tx) => {
      const defensa = await this.bloquearDefensa(tx, id);
      const jurado = await tx.findBy(MiembroJurado, { tesisId: defensa.thesisId });
      if (usuario.role !== 'administrador' && !jurado.some((miembro) => miembro.juradoId === usuario.id)) {
        throw new ForbiddenError('Solo el jurado o coordinación pueden cerrar el acta');
      }
      this.verificarActaAbierta(defensa);

      const tesis = await tx.findOne(Tesis, {
        where: { id: defensa.thesisId },
        lock: { mode: 'pessimistic_write' },
      });
      if (!tesis) throw new NotFoundError('Tesis no encontrada');
      if (tesis.estado !== 'sustentacion') throw new ConflictError('La tesis ya no está en defensa');

      const notas = await tx.findBy(DefenseScore, { defenseId: id });
      const dadas = jurado.map((miembro) => notas.find((nota) => nota.jurorId === miembro.juradoId)?.score);
      const faltantes = dadas.filter((nota) => nota === undefined).length;
      if (jurado.length !== TAMANO_JURADO || faltantes > 0) {
        throw new ConflictError(
          jurado.length !== TAMANO_JURADO
            ? 'La tesis no tiene el jurado completo'
            : `Faltan las notas de ${faltantes} miembro(s) del jurado`,
        );
      }

      const notaFinal = redondear1((dadas as number[]).reduce((suma, nota) => suma + nota, 0) / dadas.length);
      defensa.closedAt = new Date();
      defensa.finalScore = notaFinal;
      defensa.result = notaFinal >= NOTA_APROBATORIA ? 'aprobado' : 'desaprobado';
      await tx.save(defensa);

      tesis.estado = defensa.result === 'aprobado' ? 'aprobada' : 'desaprobada';
      await tx.save(tesis);
    });
    return this.obtener(usuario, id);
  }

  private async bloquearDefensa(tx: EntityManager, id: string): Promise<Defense> {
    const defensa = await tx.findOne(Defense, { where: { id }, lock: { mode: 'pessimistic_write' } });
    if (!defensa) throw new NotFoundError('Defensa no encontrada');
    return defensa;
  }

  private verificarActaAbierta(defensa: Defense) {
    if (defensa.status !== 'realizada') throw new ConflictError('La defensa aún no se realiza');
    if (defensa.closedAt) throw new ConflictError('El acta ya está cerrada');
  }

  // ── Reglas ───────────────────────────────────────────────────

  private fechaFutura(iso: string): Date {
    const fecha = new Date(iso);
    if (fecha.getTime() <= Date.now()) throw new BadRequestError('La defensa debe programarse en el futuro');
    return fecha;
  }

  /** Ningún miembro del jurado puede tener otra defensa a menos de `DURACION_DEFENSA_MINUTOS`. */
  private async verificarChoqueJurado(
    tx: EntityManager,
    tesisId: string,
    inicio: Date,
    exceptoId?: string,
  ) {
    const choque = await tx.query<{ id: string }[]>(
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
    if (choque.length) {
      throw new ConflictError(
        `Un miembro del jurado ya tiene otra defensa con menos de ${DURACION_DEFENSA_MINUTOS / 60} horas de diferencia`,
      );
    }
  }
}
