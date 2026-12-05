import { DataSource, EntityManager, In, Repository } from 'typeorm';
import { BadRequestError, ConflictError, ForbiddenError, NotFoundError } from '../../core/http/errors.js';
import { Evaluation } from '../../evaluations/evaluation.entity.js';
import { EvaluationObservation } from '../../evaluations/evaluation-observation.entity.js';
import {
  isComplete,
  MAX_SCORE,
  outcomeOf,
  partialScore,
  PASSING_SCORE,
  RUBRIC,
  type Verdict,
} from '../../evaluations/rubric.js';
import { ThesisReport } from '../../reports/thesis-report.entity.js';
import { MiembroJurado } from '../../theses/jury-member.entity.js';
import { Tesis } from '../../theses/thesis.entity.js';
import type { User } from '../../users/user.entity.js';
import type { AgregarObservacionDto, DictamenDto, PuntuarDto } from './dto/evaluacion.dto.js';
import type { TesisService } from '../tesis/tesis.service.js';

const MAX_OBSERVACIONES = 30;

export type EstadoEvaluacion = 'sin_informe' | 'pendiente' | 'en_evaluacion' | 'dictaminada';

const cronologico = (a: { createdAt: Date; id: string }, b: { createdAt: Date; id: string }) =>
  a.createdAt.getTime() - b.createdAt.getTime() || a.id.localeCompare(b.id);

const vistaObservacion = (o: EvaluationObservation) => ({ id: o.id, detail: o.detail, createdAt: o.createdAt });

function estadoDe(e: Evaluation | null | undefined, tieneInforme: boolean): EstadoEvaluacion {
  if (!tieneInforme) return 'sin_informe';
  if (e?.verdict) return 'dictaminada';
  return e && (Object.keys(e.scores).length || e.observations?.length) ? 'en_evaluacion' : 'pendiente';
}

/** Vista completa de una evaluación (la ven su autor, los tutores y el administrador). */
function vistaCompleta(e: Evaluation) {
  return {
    id: e.id,
    juror: { id: e.juror.id, name: e.juror.name },
    reportVersion: e.report.version,
    state: estadoDe(e, true),
    scores: e.scores,
    partialScore: partialScore(e.scores),
    verdict: e.verdict,
    finalScore: e.finalScore,
    submittedAt: e.submittedAt,
    observations: [...e.observations].sort(cronologico).map(vistaObservacion),
  };
}

/** Lo que ve el estudiante: dictamen y observaciones, sin las notas por criterio. */
function vistaEstudiante(e: Evaluation) {
  return {
    id: e.id,
    juror: { id: e.juror.id, name: e.juror.name },
    reportVersion: e.report.version,
    verdict: e.verdict,
    submittedAt: e.submittedAt,
    observations: [...e.observations].sort(cronologico).map(vistaObservacion),
  };
}

/** Evaluación del jurado sobre el informe final: rúbrica, borrador por jurado y consolidación. */
export class EvaluacionesService {
  constructor(
    private readonly evaluaciones: Repository<Evaluation>,
    private readonly jurado: Repository<MiembroJurado>,
    private readonly informes: Repository<ThesisReport>,
    private readonly db: DataSource,
    private readonly tesis: TesisService,
  ) {}

  // ── Lectura del propio jurado ────────────────────────────────

  /** Mis tesis como jurado, con el estado de mi evaluación sobre el informe más reciente. */
  async listarMias(usuario: User) {
    const membresias = await this.jurado.find({
      where: { juradoId: usuario.id },
      relations: { tesis: { estudiante: true } },
    });
    const idsTesis = membresias.map((m) => m.tesisId);
    if (!idsTesis.length) return [];

    const informes = await this.informes.find({ where: { thesisId: In(idsTesis) }, order: { version: 'DESC' } });
    const ultimos = new Map<string, ThesisReport>();
    for (const r of informes) if (!ultimos.has(r.thesisId)) ultimos.set(r.thesisId, r);

    const mias = await this.evaluaciones.find({
      where: { jurorId: usuario.id, thesisId: In(idsTesis) },
      relations: { observations: true },
    });

    const filas = membresias.map((m) => {
      const informe = ultimos.get(m.tesisId);
      const evaluacion = informe
        ? mias.find((e) => e.thesisId === m.tesisId && e.reportId === informe.id)
        : undefined;
      const state = estadoDe(evaluacion, Boolean(informe));
      return {
        thesis: {
          id: m.tesis.id,
          code: m.tesis.codigo,
          title: m.tesis.titulo,
          status: m.tesis.estado,
          student: { id: m.tesis.estudiante.id, name: m.tesis.estudiante.name },
        },
        juryRole: m.rol,
        report: informe ? { id: informe.id, version: informe.version, originalName: informe.originalName } : null,
        state,
        verdict: evaluacion?.verdict ?? null,
        finalScore: evaluacion?.finalScore ?? null,
        /** Hay algo por hacer: la tesis está en evaluación y aún no emití mi dictamen. */
        actionable: m.tesis.estado === 'jurado' && (state === 'pendiente' || state === 'en_evaluacion'),
      };
    });

    // Primero lo que requiere acción; luego por código de expediente.
    return filas.sort((a, b) => Number(b.actionable) - Number(a.actionable) || a.thesis.code.localeCompare(b.thesis.code));
  }

  /** Mi evaluación de una tesis. Si aún no empecé, devuelve el borrador vacío (no se guarda nada). */
  async mia(usuario: User, idTesis: string) {
    const tesis = await this.tesis.acceder(usuario, idTesis);
    if (!(await this.jurado.existsBy({ tesisId: idTesis, juradoId: usuario.id }))) {
      throw new ForbiddenError('No eres parte del jurado de esta tesis');
    }

    const informe = await this.informes.findOne({ where: { thesisId: idTesis }, order: { version: 'DESC' } });
    const evaluacion = informe
      ? await this.evaluaciones.findOne({
          where: { thesisId: idTesis, jurorId: usuario.id, reportId: informe.id },
          relations: { observations: true },
        })
      : null;

    const scores = evaluacion?.scores ?? {};
    return {
      thesis: { id: tesis.id, code: tesis.codigo, status: tesis.estado },
      report: informe ? { id: informe.id, version: informe.version, originalName: informe.originalName } : null,
      state: estadoDe(evaluacion, Boolean(informe)),
      /** Se puede modificar: la tesis está con el jurado, hay informe y no emití mi dictamen. */
      editable: tesis.estado === 'jurado' && Boolean(informe) && !evaluacion?.verdict,
      scores,
      partialScore: partialScore(scores),
      complete: isComplete(scores),
      verdict: evaluacion?.verdict ?? null,
      finalScore: evaluacion?.finalScore ?? null,
      submittedAt: evaluacion?.submittedAt ?? null,
      observations: [...(evaluacion?.observations ?? [])].sort(cronologico).map(vistaObservacion),
    };
  }

  // ── Escritura del propio jurado ──────────────────────────────

  /**
   * Ejecuta un cambio sobre mi evaluación dentro de una transacción que bloquea la tesis: exige ser
   * jurado de ella, que esté en evaluación, que haya informe y que no haya emitido ya mi dictamen.
   */
  private async conBorrador<T>(
    usuario: User,
    idTesis: string,
    cambio: (tx: EntityManager, evaluacion: Evaluation, tesis: Tesis) => Promise<T>,
  ): Promise<T> {
    return this.db.transaction(async (tx) => {
      const tesis = await tx.findOne(Tesis, { where: { id: idTesis }, lock: { mode: 'pessimistic_write' } });
      if (!tesis) throw new NotFoundError('Tesis no encontrada');
      if (!(await tx.existsBy(MiembroJurado, { tesisId: idTesis, juradoId: usuario.id }))) {
        throw new ForbiddenError('No eres parte del jurado de esta tesis');
      }
      if (tesis.estado !== 'jurado') throw new ConflictError('La tesis no está en evaluación del jurado');

      const informe = await tx.findOne(ThesisReport, { where: { thesisId: idTesis }, order: { version: 'DESC' } });
      if (!informe) throw new ConflictError('El estudiante aún no sube el informe final');

      let evaluacion = await tx.findOneBy(Evaluation, { thesisId: idTesis, jurorId: usuario.id, reportId: informe.id });
      evaluacion ??= await tx.save(
        tx.create(Evaluation, { thesisId: idTesis, jurorId: usuario.id, reportId: informe.id, scores: {} }),
      );
      if (evaluacion.verdict) throw new ConflictError('Ya emitiste tu dictamen: no se puede modificar');

      return cambio(tx, evaluacion, tesis);
    });
  }

  async puntuar(usuario: User, idTesis: string, dto: PuntuarDto) {
    const entradas = Object.entries(dto.scores);
    if (!entradas.length) throw new BadRequestError('Envía al menos una nota');

    const conocidos = new Set(RUBRIC.map((c) => c.id));
    for (const [id, valor] of entradas) {
      if (!conocidos.has(id)) throw new BadRequestError(`Criterio desconocido: ${id}`);
      if (
        typeof valor !== 'number' ||
        !Number.isFinite(valor) ||
        valor < 0 ||
        valor > MAX_SCORE ||
        !Number.isInteger(valor * 2)
      ) {
        throw new BadRequestError(`La nota de ${id} debe estar entre 0 y ${MAX_SCORE}, en pasos de 0,5`);
      }
    }

    await this.conBorrador(usuario, idTesis, async (tx, evaluacion) => {
      evaluacion.scores = { ...evaluacion.scores, ...dto.scores };
      await tx.save(evaluacion);
    });
    return this.mia(usuario, idTesis);
  }

  async agregarObservacion(usuario: User, idTesis: string, dto: AgregarObservacionDto) {
    await this.conBorrador(usuario, idTesis, async (tx, evaluacion) => {
      if ((await tx.countBy(EvaluationObservation, { evaluationId: evaluacion.id })) >= MAX_OBSERVACIONES) {
        throw new BadRequestError(`Máximo ${MAX_OBSERVACIONES} observaciones por evaluación`);
      }
      await tx.save(tx.create(EvaluationObservation, { evaluationId: evaluacion.id, detail: dto.detail.trim() }));
    });
    return this.mia(usuario, idTesis);
  }

  async quitarObservacion(usuario: User, idTesis: string, idObservacion: string) {
    await this.conBorrador(usuario, idTesis, async (tx, evaluacion) => {
      const observacion = await tx.findOneBy(EvaluationObservation, {
        id: idObservacion,
        evaluationId: evaluacion.id,
      });
      if (!observacion) throw new NotFoundError('Observación no encontrada');
      await tx.remove(observacion);
    });
    return this.mia(usuario, idTesis);
  }

  /**
   * Emite mi dictamen (definitivo). Exige los cinco criterios; «aprobado» exige nota final ≥ 11 y
   * «observado» al menos una observación. Si con este dictamen ya votaron los tres miembros, se decide
   * el estado de la tesis: todos aprueban → defensa; dos o más desaprueban → desaprobada; si no → observada.
   */
  async dictaminar(usuario: User, idTesis: string, dto: DictamenDto) {
    await this.conBorrador(usuario, idTesis, async (tx, evaluacion, tesis) => {
      if (!isComplete(evaluacion.scores)) {
        throw new BadRequestError('Califica los cinco criterios antes de dictaminar');
      }
      const notaFinal = partialScore(evaluacion.scores)!;

      if (dto.verdict === 'aprobado' && notaFinal < PASSING_SCORE) {
        throw new BadRequestError(`Con nota ${notaFinal} no se puede aprobar: el mínimo es ${PASSING_SCORE}`);
      }
      if (
        dto.verdict === 'observado' &&
        !(await tx.existsBy(EvaluationObservation, { evaluationId: evaluacion.id }))
      ) {
        throw new BadRequestError('Para observar el informe indica al menos una observación');
      }

      evaluacion.verdict = dto.verdict;
      evaluacion.finalScore = notaFinal;
      evaluacion.submittedAt = new Date();
      await tx.save(evaluacion);

      await this.consolidar(tx, tesis, evaluacion.reportId);
    });
    return this.mia(usuario, idTesis);
  }

  /** Si los miembros actuales del jurado ya dictaminaron sobre este informe, fija el estado de la tesis. */
  private async consolidar(tx: EntityManager, tesis: Tesis, idInforme: string) {
    const miembros = await tx.findBy(MiembroJurado, { tesisId: tesis.id });
    const hechas = await tx.findBy(Evaluation, { thesisId: tesis.id, reportId: idInforme });

    const dictamenes: Verdict[] = [];
    for (const m of miembros) {
      const dictamen = hechas.find((e) => e.jurorId === m.juradoId)?.verdict;
      if (!dictamen) return;
      dictamenes.push(dictamen);
    }
    if (!dictamenes.length) return;

    tesis.estado = outcomeOf(dictamenes);
    await tx.save(tesis);
  }

  // ── Lectura de todas las evaluaciones ────────────────────────

  /**
   * Evaluaciones de la tesis agrupadas por versión del informe. El administrador y los tutores ven todo;
   * el estudiante, solo dictámenes y observaciones. Un jurado no ve las de sus colegas (son independientes).
   */
  async todas(usuario: User, idTesis: string) {
    const tesis = await this.tesis.acceder(usuario, idTesis);
    const esStaff = usuario.role === 'administrador' || tesis.tutores.some((t) => t.tutorId === usuario.id);
    const esEstudiante = tesis.estudianteId === usuario.id;
    if (!esStaff && !esEstudiante) {
      throw new ForbiddenError('Las evaluaciones de cada jurado son independientes: solo ves la tuya');
    }

    const filas = await this.evaluaciones.find({
      where: { thesisId: idTesis },
      relations: { juror: true, report: true, observations: true },
    });

    const porVersion = new Map<number, Evaluation[]>();
    for (const e of filas.filter((r) => esStaff || r.verdict)) {
      porVersion.set(e.report.version, [...(porVersion.get(e.report.version) ?? []), e]);
    }

    return {
      rounds: [...porVersion.entries()]
        .sort(([a], [b]) => b - a)
        .map(([reportVersion, lista]) => ({
          reportVersion,
          evaluations: lista.sort(cronologico).map(esStaff ? vistaCompleta : vistaEstudiante),
        })),
    };
  }
}
