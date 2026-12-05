import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, EntityManager, In, Repository } from 'typeorm';
import { ThesisReport } from '../reports/thesis-report.entity.js';
import { TesisService } from '../theses/theses.service.js';
import { MiembroJurado } from '../theses/jury-member.entity.js';
import { Tesis } from '../theses/thesis.entity.js';
import type { User } from '../users/user.entity.js';
import type { AddObservationDto, SetScoresDto, VerdictDto } from './dto/evaluation.dto.js';
import { EvaluationObservation } from './evaluation-observation.entity.js';
import { Evaluation } from './evaluation.entity.js';
import {
  isComplete,
  MAX_SCORE,
  outcomeOf,
  partialScore,
  PASSING_SCORE,
  RUBRIC,
  type Verdict,
} from './rubric.js';

const MAX_OBSERVATIONS = 30;

export type EvaluationState = 'sin_informe' | 'pendiente' | 'en_evaluacion' | 'dictaminada';

const chronological = (a: { createdAt: Date; id: string }, b: { createdAt: Date; id: string }) =>
  a.createdAt.getTime() - b.createdAt.getTime() || a.id.localeCompare(b.id);

const observationView = (o: EvaluationObservation) => ({ id: o.id, detail: o.detail, createdAt: o.createdAt });

function stateOf(e: Evaluation | null | undefined, hasReport: boolean): EvaluationState {
  if (!hasReport) return 'sin_informe';
  if (e?.verdict) return 'dictaminada';
  return e && (Object.keys(e.scores).length || e.observations?.length) ? 'en_evaluacion' : 'pendiente';
}

/** Vista completa de una evaluación (la ven su autor, los tutores y el administrador). */
function fullView(e: Evaluation) {
  return {
    id: e.id,
    juror: { id: e.juror.id, name: e.juror.name },
    reportVersion: e.report.version,
    state: stateOf(e, true),
    scores: e.scores,
    partialScore: partialScore(e.scores),
    verdict: e.verdict,
    finalScore: e.finalScore,
    submittedAt: e.submittedAt,
    observations: [...e.observations].sort(chronological).map(observationView),
  };
}

/** Lo que ve el estudiante: dictamen y observaciones, sin las notas por criterio. */
function studentView(e: Evaluation) {
  return {
    id: e.id,
    juror: { id: e.juror.id, name: e.juror.name },
    reportVersion: e.report.version,
    verdict: e.verdict,
    submittedAt: e.submittedAt,
    observations: [...e.observations].sort(chronological).map(observationView),
  };
}

@Injectable()
export class EvaluationsService {
  constructor(
    @InjectRepository(Evaluation) private readonly evaluations: Repository<Evaluation>,
    @InjectRepository(MiembroJurado) private readonly jury: Repository<MiembroJurado>,
    @InjectRepository(ThesisReport) private readonly reports: Repository<ThesisReport>,
    private readonly db: DataSource,
    private readonly theses: TesisService,
  ) {}

  // ── Lectura del propio jurado ────────────────────────────────

  /** Mis tesis como jurado, con el estado de mi evaluación sobre el informe más reciente. */
  async mineList(user: User) {
    const memberships = await this.jury.find({ where: { juradoId: user.id }, relations: { tesis: { estudiante: true } } });
    const thesisIds = memberships.map((m) => m.tesisId);
    if (!thesisIds.length) return [];

    const reports = await this.reports.find({ where: { thesisId: In(thesisIds) }, order: { version: 'DESC' } });
    const latest = new Map<string, ThesisReport>();
    for (const r of reports) if (!latest.has(r.thesisId)) latest.set(r.thesisId, r);

    const mine = await this.evaluations.find({
      where: { jurorId: user.id, thesisId: In(thesisIds) },
      relations: { observations: true },
    });

    const rows = memberships.map((m) => {
      const report = latest.get(m.tesisId);
      const evaluation = report ? mine.find((e) => e.thesisId === m.tesisId && e.reportId === report.id) : undefined;
      const state = stateOf(evaluation, Boolean(report));
      return {
        thesis: {
          id: m.tesis.id,
          code: m.tesis.codigo,
          title: m.tesis.titulo,
          status: m.tesis.estado,
          student: { id: m.tesis.estudiante.id, name: m.tesis.estudiante.name },
        },
        juryRole: m.rol,
        report: report ? { id: report.id, version: report.version, originalName: report.originalName } : null,
        state,
        verdict: evaluation?.verdict ?? null,
        finalScore: evaluation?.finalScore ?? null,
        /** Hay algo por hacer: la tesis está en evaluación y aún no emití mi dictamen. */
        actionable: m.tesis.estado === 'jurado' && (state === 'pendiente' || state === 'en_evaluacion'),
      };
    });

    // Primero lo que requiere acción; luego por código de expediente.
    return rows.sort((a, b) => Number(b.actionable) - Number(a.actionable) || a.thesis.code.localeCompare(b.thesis.code));
  }

  /** Mi evaluación de una tesis. Si aún no empecé, devuelve el borrador vacío (no se guarda nada). */
  async mine(user: User, thesisId: string) {
    const thesis = await this.theses.acceder(user, thesisId);
    if (!(await this.jury.existsBy({ tesisId: thesisId, juradoId: user.id }))) {
      throw new ForbiddenException('No eres parte del jurado de esta tesis');
    }

    const report = await this.reports.findOne({ where: { thesisId }, order: { version: 'DESC' } });
    const evaluation = report
      ? await this.evaluations.findOne({
          where: { thesisId, jurorId: user.id, reportId: report.id },
          relations: { observations: true },
        })
      : null;

    const scores = evaluation?.scores ?? {};
    return {
      thesis: { id: thesis.id, code: thesis.codigo, status: thesis.estado },
      report: report ? { id: report.id, version: report.version, originalName: report.originalName } : null,
      state: stateOf(evaluation, Boolean(report)),
      /** Se puede modificar: la tesis está con el jurado, hay informe y no emití mi dictamen. */
      editable: thesis.estado === 'jurado' && Boolean(report) && !evaluation?.verdict,
      scores,
      partialScore: partialScore(scores),
      complete: isComplete(scores),
      verdict: evaluation?.verdict ?? null,
      finalScore: evaluation?.finalScore ?? null,
      submittedAt: evaluation?.submittedAt ?? null,
      observations: [...(evaluation?.observations ?? [])].sort(chronological).map(observationView),
    };
  }

  // ── Escritura del propio jurado ──────────────────────────────

  /**
   * Ejecuta un cambio sobre mi evaluación dentro de una transacción que bloquea la tesis: exige ser
   * jurado de ella, que esté en evaluación, que haya informe y que no haya emitido ya mi dictamen.
   */
  private async withDraft<T>(
    user: User,
    thesisId: string,
    change: (tx: EntityManager, evaluation: Evaluation, thesis: Tesis) => Promise<T>,
  ): Promise<T> {
    return this.db.transaction(async (tx) => {
      const thesis = await tx.findOne(Tesis, { where: { id: thesisId }, lock: { mode: 'pessimistic_write' } });
      if (!thesis) throw new NotFoundException('Tesis no encontrada');
      if (!(await tx.existsBy(MiembroJurado, { tesisId: thesisId, juradoId: user.id }))) {
        throw new ForbiddenException('No eres parte del jurado de esta tesis');
      }
      if (thesis.estado !== 'jurado') throw new ConflictException('La tesis no está en evaluación del jurado');

      const report = await tx.findOne(ThesisReport, { where: { thesisId }, order: { version: 'DESC' } });
      if (!report) throw new ConflictException('El estudiante aún no sube el informe final');

      let evaluation = await tx.findOneBy(Evaluation, { thesisId, jurorId: user.id, reportId: report.id });
      evaluation ??= await tx.save(tx.create(Evaluation, { thesisId, jurorId: user.id, reportId: report.id, scores: {} }));
      if (evaluation.verdict) throw new ConflictException('Ya emitiste tu dictamen: no se puede modificar');

      return change(tx, evaluation, thesis);
    });
  }

  async setScores(user: User, thesisId: string, dto: SetScoresDto) {
    const entries = Object.entries(dto.scores);
    if (!entries.length) throw new BadRequestException('Envía al menos una nota');

    const known = new Set(RUBRIC.map((c) => c.id));
    for (const [id, value] of entries) {
      if (!known.has(id)) throw new BadRequestException(`Criterio desconocido: ${id}`);
      if (typeof value !== 'number' || !Number.isFinite(value) || value < 0 || value > MAX_SCORE || !Number.isInteger(value * 2)) {
        throw new BadRequestException(`La nota de ${id} debe estar entre 0 y ${MAX_SCORE}, en pasos de 0,5`);
      }
    }

    await this.withDraft(user, thesisId, async (tx, evaluation) => {
      evaluation.scores = { ...evaluation.scores, ...dto.scores };
      await tx.save(evaluation);
    });
    return this.mine(user, thesisId);
  }

  async addObservation(user: User, thesisId: string, dto: AddObservationDto) {
    await this.withDraft(user, thesisId, async (tx, evaluation) => {
      if ((await tx.countBy(EvaluationObservation, { evaluationId: evaluation.id })) >= MAX_OBSERVATIONS) {
        throw new BadRequestException(`Máximo ${MAX_OBSERVATIONS} observaciones por evaluación`);
      }
      await tx.save(tx.create(EvaluationObservation, { evaluationId: evaluation.id, detail: dto.detail.trim() }));
    });
    return this.mine(user, thesisId);
  }

  async removeObservation(user: User, thesisId: string, observationId: string) {
    await this.withDraft(user, thesisId, async (tx, evaluation) => {
      const observation = await tx.findOneBy(EvaluationObservation, { id: observationId, evaluationId: evaluation.id });
      if (!observation) throw new NotFoundException('Observación no encontrada');
      await tx.remove(observation);
    });
    return this.mine(user, thesisId);
  }

  /**
   * Emite mi dictamen (definitivo). Exige los cinco criterios; «aprobado» exige nota final ≥ 11 y
   * «observado» al menos una observación. Si con este dictamen ya votaron los tres miembros, se decide
   * el estado de la tesis: todos aprueban → defensa; dos o más desaprueban → desaprobada; si no → observada.
   */
  async verdict(user: User, thesisId: string, dto: VerdictDto) {
    await this.withDraft(user, thesisId, async (tx, evaluation, thesis) => {
      if (!isComplete(evaluation.scores)) throw new BadRequestException('Califica los cinco criterios antes de dictaminar');
      const finalScore = partialScore(evaluation.scores)!;

      if (dto.verdict === 'aprobado' && finalScore < PASSING_SCORE) {
        throw new BadRequestException(`Con nota ${finalScore} no se puede aprobar: el mínimo es ${PASSING_SCORE}`);
      }
      if (dto.verdict === 'observado' && !(await tx.existsBy(EvaluationObservation, { evaluationId: evaluation.id }))) {
        throw new BadRequestException('Para observar el informe indica al menos una observación');
      }

      evaluation.verdict = dto.verdict;
      evaluation.finalScore = finalScore;
      evaluation.submittedAt = new Date();
      await tx.save(evaluation);

      await this.consolidate(tx, thesis, evaluation.reportId);
    });
    return this.mine(user, thesisId);
  }

  /** Si los miembros actuales del jurado ya dictaminaron sobre este informe, fija el estado de la tesis. */
  private async consolidate(tx: EntityManager, thesis: Tesis, reportId: string) {
    const members = await tx.findBy(MiembroJurado, { tesisId: thesis.id });
    const done = await tx.findBy(Evaluation, { thesisId: thesis.id, reportId });

    const verdicts: Verdict[] = [];
    for (const m of members) {
      const verdict = done.find((e) => e.jurorId === m.juradoId)?.verdict;
      if (!verdict) return;
      verdicts.push(verdict);
    }
    if (!verdicts.length) return;

    thesis.estado = outcomeOf(verdicts);
    await tx.save(thesis);
  }

  // ── Lectura de todas las evaluaciones ────────────────────────

  /**
   * Evaluaciones de la tesis agrupadas por versión del informe. El administrador y los tutores ven todo;
   * el estudiante, solo dictámenes y observaciones. Un jurado no ve las de sus colegas (son independientes).
   */
  async all(user: User, thesisId: string) {
    const thesis = await this.theses.acceder(user, thesisId);
    const isStaff = user.role === 'administrador' || thesis.tutores.some((t) => t.tutorId === user.id);
    const isStudent = thesis.estudianteId === user.id;
    if (!isStaff && !isStudent) {
      throw new ForbiddenException('Las evaluaciones de cada jurado son independientes: solo ves la tuya');
    }

    const rows = await this.evaluations.find({
      where: { thesisId },
      relations: { juror: true, report: true, observations: true },
    });

    const byVersion = new Map<number, Evaluation[]>();
    for (const e of rows.filter((r) => isStaff || r.verdict)) {
      byVersion.set(e.report.version, [...(byVersion.get(e.report.version) ?? []), e]);
    }

    return {
      rounds: [...byVersion.entries()]
        .sort(([a], [b]) => b - a)
        .map(([reportVersion, list]) => ({
          reportVersion,
          evaluations: list.sort(chronological).map(isStaff ? fullView : studentView),
        })),
    };
  }
}
