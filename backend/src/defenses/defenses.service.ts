import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, EntityManager, Repository } from 'typeorm';
import { ThesesService } from '../theses/theses.service.js';
import { JURY_ROLES } from '../theses/thesis.constants.js';
import { Thesis } from '../theses/thesis.entity.js';
import type { User } from '../users/user.entity.js';
import { DEFENSE_DURATION_MINUTES } from './defense.constants.js';
import { Defense } from './defense.entity.js';
import type { CreateDefenseDto, ListDefensesQuery, UpdateDefenseDto } from './dto/defense.dto.js';

const RELATIONS = {
  scheduler: true,
  thesis: { student: true, tutors: true, jury: { juror: true } },
} as const;

/** El jurado completo tiene tres miembros: presidente, secretario y vocal. */
const JURY_SIZE = JURY_ROLES.length;

/**
 * Vista de una sustentación. `thesis` debe traer estudiante, tutores y jurado cargados.
 * Quienes pueden ver la tesis ven la sustentación; lo que sigue de las notas se agrega en el módulo de actas.
 */
export function defenseView(d: Defense) {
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
    jury: [...d.thesis.jury]
      .sort((a, b) => JURY_ROLES.indexOf(a.role) - JURY_ROLES.indexOf(b.role))
      .map((j) => ({ id: j.juror.id, name: j.juror.name, role: j.role })),
  };
}

@Injectable()
export class DefensesService {
  constructor(
    @InjectRepository(Defense) protected readonly defenses: Repository<Defense>,
    @InjectRepository(Thesis) private readonly theses: Repository<Thesis>,
    protected readonly db: DataSource,
    protected readonly thesesService: ThesesService,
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
      .innerJoinAndSelect('d.scheduler', 'sc');

    const asJuror = 't.id IN (SELECT thesis_id FROM jury_members WHERE juror_id = :uid)';
    if (user.role === 'universitario') qb.andWhere('t.studentId = :uid', { uid: user.id });
    else if (user.role === 'docente') {
      qb.andWhere(`(t.id IN (SELECT thesis_id FROM thesis_tutors WHERE tutor_id = :uid) OR ${asJuror})`, {
        uid: user.id,
      });
    } else if (user.role === 'jurado') qb.andWhere(asJuror, { uid: user.id });
    else if (user.role !== 'administrador') qb.andWhere('1 = 0');

    if (query.status) qb.andWhere('d.status = :status', { status: query.status });
    if (query.from) qb.andWhere('d.startsAt >= :from', { from: new Date(query.from) });
    if (query.to) qb.andWhere('d.startsAt <= :to', { to: new Date(query.to) });
    this.extendList(qb, query);

    const [rows, total] = await qb
      .orderBy('d.startsAt', 'ASC')
      .addOrderBy('d.id', 'ASC')
      .skip((query.page - 1) * query.limit)
      .take(query.limit)
      .getManyAndCount();

    return { data: rows.map((d) => this.view(d, user)), total, page: query.page, limit: query.limit };
  }

  async get(user: User, id: string) {
    const defense = await this.load(id);
    await this.thesesService.access(user, defense.thesisId);
    return this.view(defense, user);
  }

  /** Punto de extensión: el módulo de actas añade filtros y datos a la vista. */
  protected extendList(_qb: import('typeorm').SelectQueryBuilder<Defense>, _query: ListDefensesQuery): void {}

  protected view(defense: Defense, _user: User) {
    return defenseView(defense);
  }

  protected async load(id: string): Promise<Defense> {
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
    await this.defenses.delete({ id });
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
