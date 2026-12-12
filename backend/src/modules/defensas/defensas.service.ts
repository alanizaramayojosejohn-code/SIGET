import { BadRequestError, ConflictError, ForbiddenError, NotFoundError } from '../../core/http/errors.js';
import type { DocumentosRepository } from '../documentos/documentos.repository.js';
import { ROLES_JURADO } from '../tesis/constantes.js';
import type { TesisRepository } from '../tesis/tesis.repository.js';
import type { TesisService } from '../tesis/tesis.service.js';
import type { User } from '../usuarios/usuario.entity.js';
import {
  DURACION_DEFENSA_MINUTOS,
  MAX_REPROGRAMACIONES_DEFENSA,
  NOTA_APROBATORIA,
} from './constantes.js';
import type { Defense } from './defensa.entity.js';
import type { DefensasRepository } from './defensas.repository.js';
import type {
  ActualizarDefensaDto,
  CrearDefensaDto,
  ListarDefensasDto,
  NotaDefensaDto,
} from './dto/defensa.dto.js';
import { vistaDefensa } from './vistas.js';

/** El jurado completo tiene tres miembros: presidente, secretario y vocal. */
const TAMANO_JURADO = ROLES_JURADO.length;

const redondear1 = (numero: number) => Math.round(numero * 10) / 10;

/** Programación, realización y acta de las defensas de tesis. */
export class DefensasService {
  constructor(
    private readonly repo: DefensasRepository,
    private readonly tesis: TesisRepository,
    private readonly documentos: DocumentosRepository,
    private readonly servicioTesis: TesisService,
  ) {}

  // ── Consulta ─────────────────────────────────────────────────

  /** Defensas visibles según el rol: todas (administrador) o las de las tesis a las que tienes acceso. */
  async listar(usuario: User, consulta: ListarDefensasDto) {
    const [filas, total] = await this.repo.listarVisibles(usuario, consulta);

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
    const defensa = await this.repo.buscarCompleta(id);
    if (!defensa) throw new NotFoundError('Defensa no encontrada');
    return defensa;
  }

  // ── Programación (administrador) ─────────────────────────────

  async programar(administrador: User, dto: CrearDefensaDto) {
    const tesis = await this.tesis.buscarPorId(dto.thesisId);
    if (!tesis) throw new BadRequestError('La tesis no existe');
    if (tesis.estado !== 'sustentacion') {
      throw new ConflictError('La tesis debe estar en estado «sustentacion» (informe aprobado por el jurado)');
    }
    if (tesis.jurado.length !== TAMANO_JURADO) throw new ConflictError('La tesis no tiene el jurado completo');

    // El proyecto debe haber sido aprobado por el jurado: no basta con el estado de la tesis.
    const proyecto = await this.documentos.buscarPorTipo(tesis.id, 'proyecto');
    if (proyecto?.estado !== 'aprobado_jurado') {
      throw new ConflictError('El proyecto debe estar aprobado por el jurado antes de programar la defensa');
    }

    const inicio = this.fechaFutura(dto.startsAt);

    const id = await this.repo.transaccion(async (tx) => {
      // Programar es poco frecuente: un candado global evita que dos defensas se crucen por una carrera.
      await tx.bloquearProgramacion();
      if (await tx.existeParaTesis(tesis.id)) {
        throw new ConflictError('Esta tesis ya tiene una defensa programada');
      }
      await this.verificarChoqueJurado(tx, tesis.id, inicio);

      const guardada = await tx.crear({
        thesisId: tesis.id,
        startsAt: inicio,
        mode: dto.mode,
        place: dto.place.trim(),
        note: dto.note?.trim() ?? '',
        scheduledBy: administrador.id,
      });
      return guardada.id;
    });
    return this.obtener(administrador, id);
  }

  async actualizar(administrador: User, id: string, dto: ActualizarDefensaDto) {
    const defensa = await this.cargar(id);
    if (defensa.status !== 'programada') throw new ConflictError('La defensa ya se realizó');

    await this.repo.transaccion(async (tx) => {
      await tx.bloquearProgramacion();
      const actual = await tx.bloquear(id);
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
      await tx.guardar(actual);
    });
    return this.obtener(administrador, id);
  }

  async eliminar(id: string) {
    const defensa = await this.repo.buscarSimple(id);
    if (!defensa) throw new NotFoundError('Defensa no encontrada');
    if (defensa.status !== 'programada') throw new ConflictError('La defensa ya se realizó');
    await this.repo.eliminar(defensa);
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

    await this.repo.transaccion(async (tx) => {
      const actual = await tx.bloquear(id);
      if (!actual) throw new NotFoundError('Defensa no encontrada');
      if (actual.status !== 'programada') throw new ConflictError('La defensa ya se realizó');
      if (actual.startsAt.getTime() > Date.now()) {
        throw new ConflictError('Aún no llega la fecha de la defensa');
      }
      actual.status = 'realizada';
      actual.heldAt = new Date();
      await tx.guardar(actual);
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

    await this.repo.transaccion(async (tx, tesisTx) => {
      // Bloquea la defensa: una nota no puede entrar mientras otro miembro cierra el acta.
      const defensa = await this.bloquearDefensa(tx, id);
      if (!(await tesisTx.esMiembroJurado(defensa.thesisId, usuario.id))) {
        throw new ForbiddenError('Solo los miembros del jurado registran notas en el acta');
      }
      this.verificarActaAbierta(defensa);

      const observaciones = dto.observations?.trim();
      await tx.fijarNota(id, usuario.id, dto.score, observaciones);
    });
    return this.obtener(usuario, id);
  }

  /**
   * Cierra el acta (un miembro del jurado o coordinación) cuando los tres miembros ya pusieron su nota:
   * la nota final es el promedio, y con 11 o más la tesis queda `aprobada`; si no, `desaprobada`.
   */
  async cerrar(usuario: User, id: string) {
    await this.repo.transaccion(async (tx, tesisTx) => {
      const defensa = await this.bloquearDefensa(tx, id);
      const jurado = await tesisTx.listarJurado(defensa.thesisId);
      if (usuario.role !== 'administrador' && !jurado.some((miembro) => miembro.juradoId === usuario.id)) {
        throw new ForbiddenError('Solo el jurado o coordinación pueden cerrar el acta');
      }
      this.verificarActaAbierta(defensa);

      const tesis = await tesisTx.bloquearTesis(defensa.thesisId);
      if (!tesis) throw new NotFoundError('Tesis no encontrada');
      if (tesis.estado !== 'sustentacion') throw new ConflictError('La tesis ya no está en defensa');

      const notas = await tx.listarNotas(id);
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
      await tx.guardar(defensa);

      tesis.estado = defensa.result === 'aprobado' ? 'aprobada' : 'desaprobada';
      await tesisTx.guardar(tesis);
    });
    return this.obtener(usuario, id);
  }

  private async bloquearDefensa(tx: DefensasRepository, id: string): Promise<Defense> {
    const defensa = await tx.bloquear(id);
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
  private async verificarChoqueJurado(tx: DefensasRepository, tesisId: string, inicio: Date, exceptoId?: string) {
    if (await tx.hayChoqueJurado(tesisId, inicio, exceptoId)) {
      throw new ConflictError(
        `Un miembro del jurado ya tiene otra defensa con menos de ${DURACION_DEFENSA_MINUTOS / 60} horas de diferencia`,
      );
    }
  }
}
