import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, EntityManager, Repository } from 'typeorm';
import { PASSING_SCORE } from '../evaluations/rubric.js';
import { JuryMember } from '../theses/jury-member.entity.js';
import { ThesesService } from '../theses/theses.service.js';
import { JURY_ROLES } from '../theses/thesis.constants.js';
import { Thesis } from '../theses/thesis.entity.js';
import type { User } from '../users/user.entity.js';
import { DEFENSE_DURATION_MINUTES } from './defense.constants.js';
import { DefenseScore } from './defense-score.entity.js';
import { Defense } from './defense.entity.js';
import type { CreateDefenseDto, ListDefensesQuery, ScoreDto, UpdateDefenseDto } from './dto/defense.dto.js';

const RELATIONS = {
  scheduler: true,
  scores: true,
  thesis: { student: true, tutors: true, jury: { juror: true } },
} as const;

/** El jurado completo tiene tres miembros: presidente, secretario y vocal. */
const JURY_SIZE = JURY_ROLES.length;

const round1 = (n: number) => Math.round(n * 10) / 10;

/**
 * Vista de una sustentación. Necesita la tesis con estudiante, tutores y jurado, y las notas del acta.
 * Visibilidad del acta: el administrador y el jurado ven las notas de cada miembro desde el principio;
 * los tutores, solo con el acta cerrada; el estudiante nunca ve notas individuales. La nota final y el
 * resultado los ve cualquiera con acceso, una vez cerrada.
 */
export function defenseView(d: Defense, user: User) {
  const isAdmin = user.role === 'administrador';
  const isJuror = d.thesis.jury.some((j) => j.jurorId === user.id);
  const isTutor = d.thesis.tutors.some((t) => t.tutorId === user.id);
  const closed = d.closedAt !== null;

  const jury = [...d.thesis.jury]
    .sort((a, b) => JURY_ROLES.indexOf(a.role) - JURY_ROLES.indexOf(b.role))
    .map((j) => ({ id: j.juror.id, name: j.juror.name, role: j.role }));
  const scoreOf = new Map(d.scores.map((s) => [s.jurorId, s.score]));

  return {
    id: d.id,
    startsAt: d.startsAt,
    mode: d.mode,
    place: d.place,
    note: d.note,
    status: d.status,
    heldAt: d.heldAt,
    thesis: { id: d.thesis.id, code: d.thesis.code, title: d.thesis.title, status: d.thesis.status },
    student: { id: d.thesis.student.id, name: d.thesis.student.name },
    jury,
    acta: {
      closed,
      closedAt: d.closedAt,
      finalScore: closed ? d.finalScore : null,
      result: closed ? d.result : null,
      ...(isAdmin || isJuror ? { complete: jury.every((j) => scoreOf.has(j.id)) } : {}),
      ...(isAdmin || isJuror || (isTutor && closed)
        ? { scores: jury.map((j) => ({ jurorId: j.id, name: j.name, role: j.role, score: scoreOf.get(j.id) ?? null })) }
        : {}),
      ...(isJuror ? { myScore: scoreOf.get(user.id) ?? null } : {}),
    },
  };
}

@Injectable()
export class DefensesService {
  constructor(
    @InjectRepository(Defense) private readonly defenses: Repository<Defense>,
    @InjectRepository(Thesis) private readonly theses: Repository<Thesis>,
    private readonly db: DataSource,
    private readonly thesesService: ThesesService,
  ) {}

  // ── Consulta ─────────────────────────────────────────────────

  /** Sustentaciones visibles según el rol: todas (administrador) o las de las tesis a las que tienes acceso. */
  async list(user: User, query: ListDefensesQuery) {
    const qb = this.defenses
      .createQueryBuilder('d')
      .innerJoinAndSelect('d.thesis', 't')
      .innerJoinAndSelect('t.student', 's')
      .leftJoinAndSelect('t.tutors', 'tt')
      .leftJoinAndSelect('t.jury', 'jm')
      .leftJoinAndSelect('jm.juror', 'ju')
      .leftJoinAndSelect('d.scores', 'ds')
      .innerJoinAndSelect('d.scheduler', 'sc');

    const asJuror = 't.id IN (SELECT thesis_id FROM jury_members WHERE juror_id = :uid)';
    if (user.role === 'universitario') qb.andWhere('t.studentId = :uid', { uid: user.id });
    else if (user.role === 'docente') {
      qb.andWhere(`(t.id IN (SELECT thesis_id FROM thesis_tutors WHERE tutor_id = :uid) OR ${asJuror})`, {
        uid: user.id,
      });
    } else if (user.role === 'jurado') qb.andWhere(asJuror, { uid: user.id });
    else if (user.role !== 'administrador') qb.andWhere('1 = 0');

    if (query.thesisId) qb.andWhere('t.id = :thesisId', { thesisId: query.thesisId });
    if (query.status) qb.andWhere('d.status = :status', { status: query.status });
    if (query.from) qb.andWhere('d.startsAt >= :from', { from: new Date(query.from) });
    if (query.to) qb.andWhere('d.startsAt <= :to', { to: new Date(query.to) });
    if (query.closed !== undefined) qb.andWhere(query.closed ? 'd.closedAt IS NOT NULL' : 'd.closedAt IS NULL');

    const [rows, total] = await qb
      .orderBy('d.startsAt', 'ASC')
      .addOrderBy('d.id', 'ASC')
      .skip((query.page - 1) * query.limit)
      .take(query.limit)
      .getManyAndCount();

    return { data: rows.map((d) => defenseView(d, user)), total, page: query.page, limit: query.limit };
  }

  async get(user: User, id: string) {
    const defense = await this.load(id);
    await this.thesesService.access(user, defense.thesisId);
    return defenseView(defense, user);
  }

  private async load(id: string): Promise<Defense> {
    const defense = await this.defenses.findOne({ where: { id }, relations: RELATIONS });
    if (!defense) throw new NotFoundException('Sustentación no encontrada');
    return defense;
  }

  // ── Programación (administrador) ─────────────────────────────

  async schedule(admin: User, dto: CreateDefenseDto) {
    const thesis = await this.theses.findOne({ where: { id: dto.thesisId }, relations: { jury: true } });
    if (!thesis) throw new BadRequestException('La tesis no existe');
    if (thesis.status !== 'sustentacion') {
      throw new ConflictException('La tesis debe estar en estado «sustentacion» (informe aprobado por el jurado)');
    }
    if (thesis.jury.length !== JURY_SIZE) throw new ConflictException('La tesis no tiene el jurado completo');

    const startsAt = this.futureDate(dto.startsAt);

    const id = await this.db.transaction(async (tx) => {
      // Programar es poco frecuente: un candado global evita que dos sustentaciones se crucen por una carrera.
      await tx.query(`SELECT pg_advisory_xact_lock(hashtext('defense-scheduling'))`);
      if (await tx.existsBy(Defense, { thesisId: thesis.id })) {
        throw new ConflictException('Esta tesis ya tiene una sustentación programada');
      }
      await this.assertNoJurorClash(tx, thesis.id, startsAt);

      const saved = await tx.save(
        tx.create(Defense, {
          thesisId: thesis.id,
          startsAt,
          mode: dto.mode,
          place: dto.place.trim(),
          note: dto.note?.trim() ?? '',
          scheduledBy: admin.id,
        }),
      );
      return saved.id;
    });
    return this.get(admin, id);
  }

  async update(admin: User, id: string, dto: UpdateDefenseDto) {
    const defense = await this.load(id);
    if (defense.status !== 'programada') throw new ConflictException('La sustentación ya se realizó');

    await this.db.transaction(async (tx) => {
      await tx.query(`SELECT pg_advisory_xact_lock(hashtext('defense-scheduling'))`);
      const current = await tx.findOne(Defense, { where: { id }, lock: { mode: 'pessimistic_write' } });
      if (!current) throw new NotFoundException('Sustentación no encontrada');
      if (current.status !== 'programada') throw new ConflictException('La sustentación ya se realizó');

      if (dto.startsAt !== undefined) {
        current.startsAt = this.futureDate(dto.startsAt);
        await this.assertNoJurorClash(tx, current.thesisId, current.startsAt, current.id);
      }
      if (dto.mode !== undefined) current.mode = dto.mode;
      if (dto.place !== undefined) current.place = dto.place.trim();
      if (dto.note !== undefined) current.note = dto.note.trim();
      await tx.save(current);
    });
    return this.get(admin, id);
  }

  async remove(id: string) {
    const defense = await this.defenses.findOneBy({ id });
    if (!defense) throw new NotFoundException('Sustentación no encontrada');
    if (defense.status !== 'programada') throw new ConflictException('La sustentación ya se realizó');
    await this.defenses.remove(defense);
  }

  /**
   * Da la sustentación por realizada. Lo hace coordinación o el presidente del jurado, y solo cuando ya
   * llegó la fecha. A partir de aquí el jurado puede registrar sus notas en el acta.
   */
  async hold(user: User, id: string) {
    const defense = await this.load(id);
    const isPresident = defense.thesis.jury.some((j) => j.jurorId === user.id && j.role === 'presidente');
    if (user.role !== 'administrador' && !isPresident) {
      throw new ForbiddenException('Solo coordinación o el presidente del jurado pueden dar la sustentación por realizada');
    }

    await this.db.transaction(async (tx) => {
      const current = await tx.findOne(Defense, { where: { id }, lock: { mode: 'pessimistic_write' } });
      if (!current) throw new NotFoundException('Sustentación no encontrada');
      if (current.status !== 'programada') throw new ConflictException('La sustentación ya se realizó');
      if (current.startsAt.getTime() > Date.now()) {
        throw new ConflictException('Aún no llega la fecha de la sustentación');
      }
      current.status = 'realizada';
      current.heldAt = new Date();
      await tx.save(current);
    });
    return this.get(user, id);
  }

  // ── Acta ─────────────────────────────────────────────────────

  /**
   * Un miembro del jurado registra (o corrige) su nota de la sustentación ya realizada, mientras el acta
   * siga abierta. Las notas son de 0 a 20, en pasos de 0,5.
   */
  async score(user: User, id: string, dto: ScoreDto) {
    if (!Number.isInteger(dto.score * 2)) throw new BadRequestException('La nota debe ir en pasos de 0,5');

    await this.db.transaction(async (tx) => {
      // Bloquea la sustentación: una nota no puede entrar mientras otro miembro cierra el acta.
      const defense = await this.lockedDefense(tx, id);
      if (!(await tx.existsBy(JuryMember, { thesisId: defense.thesisId, jurorId: user.id }))) {
        throw new ForbiddenException('Solo los miembros del jurado registran notas en el acta');
      }
      this.assertOpenActa(defense);

      const existing = await tx.findOneBy(DefenseScore, { defenseId: id, jurorId: user.id });
      if (existing) {
        existing.score = dto.score;
        await tx.save(existing);
      } else {
        await tx.save(tx.create(DefenseScore, { defenseId: id, jurorId: user.id, score: dto.score }));
      }
    });
    return this.get(user, id);
  }

  /**
   * Cierra el acta (un miembro del jurado o coordinación) cuando los tres miembros ya pusieron su nota:
   * la nota final es el promedio, y con 11 o más la tesis queda `aprobada`; si no, `desaprobada`.
   */
  async close(user: User, id: string) {
    await this.db.transaction(async (tx) => {
      const defense = await this.lockedDefense(tx, id);
      const jury = await tx.findBy(JuryMember, { thesisId: defense.thesisId });
      if (user.role !== 'administrador' && !jury.some((j) => j.jurorId === user.id)) {
        throw new ForbiddenException('Solo el jurado o coordinación pueden cerrar el acta');
      }
      this.assertOpenActa(defense);

      const thesis = await tx.findOne(Thesis, { where: { id: defense.thesisId }, lock: { mode: 'pessimistic_write' } });
      if (!thesis) throw new NotFoundException('Tesis no encontrada');
      if (thesis.status !== 'sustentacion') throw new ConflictException('La tesis ya no está en sustentación');

      const scores = await tx.findBy(DefenseScore, { defenseId: id });
      const given = jury.map((j) => scores.find((s) => s.jurorId === j.jurorId)?.score);
      const missing = given.filter((n) => n === undefined).length;
      if (jury.length !== JURY_SIZE || missing > 0) {
        throw new ConflictException(
          jury.length !== JURY_SIZE ? 'La tesis no tiene el jurado completo' : `Faltan las notas de ${missing} miembro(s) del jurado`,
        );
      }

      const finalScore = round1((given as number[]).reduce((sum, n) => sum + n, 0) / given.length);
      defense.closedAt = new Date();
      defense.finalScore = finalScore;
      defense.result = finalScore >= PASSING_SCORE ? 'aprobado' : 'desaprobado';
      await tx.save(defense);

      thesis.status = defense.result === 'aprobado' ? 'aprobada' : 'desaprobada';
      await tx.save(thesis);
    });
    return this.get(user, id);
  }

  private async lockedDefense(tx: EntityManager, id: string): Promise<Defense> {
    const defense = await tx.findOne(Defense, { where: { id }, lock: { mode: 'pessimistic_write' } });
    if (!defense) throw new NotFoundException('Sustentación no encontrada');
    return defense;
  }

  private assertOpenActa(defense: Defense) {
    if (defense.status !== 'realizada') throw new ConflictException('La sustentación aún no se realiza');
    if (defense.closedAt) throw new ConflictException('El acta ya está cerrada');
  }

  // ── Reglas ───────────────────────────────────────────────────

  private futureDate(iso: string): Date {
    const date = new Date(iso);
    if (date.getTime() <= Date.now()) throw new BadRequestException('La sustentación debe programarse en el futuro');
    return date;
  }

  /** Ningún miembro del jurado puede tener otra sustentación a menos de `DEFENSE_DURATION_MINUTES`. */
  private async assertNoJurorClash(tx: EntityManager, thesisId: string, startsAt: Date, exceptId?: string) {
    const clash = await tx.query<{ id: string }[]>(
      `SELECT d.id FROM defenses d
         JOIN jury_members other ON other.thesis_id = d.thesis_id
         JOIN jury_members mine ON mine.juror_id = other.juror_id AND mine.thesis_id = $1
        WHERE d.status = 'programada'
          AND d.thesis_id <> $1
          AND ($3::uuid IS NULL OR d.id <> $3)
          AND d.starts_at > $2::timestamptz - make_interval(mins => $4)
          AND d.starts_at < $2::timestamptz + make_interval(mins => $4)
        LIMIT 1`,
      [thesisId, startsAt, exceptId ?? null, DEFENSE_DURATION_MINUTES],
    );
    if (clash.length) {
      throw new ConflictException(
        `Un miembro del jurado ya tiene otra sustentación con menos de ${DEFENSE_DURATION_MINUTES / 60} horas de diferencia`,
      );
    }
  }
}
