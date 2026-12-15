import { ErrorSolicitudInvalida, ErrorConflicto, ErrorProhibido, ErrorNoEncontrado } from '../../core/http/errores.js';
import type { DocumentosRepository } from '../documentos/documentos.repository.js';
import { TAMANO_TRIBUNAL } from '../tesis/constantes.js';
import type { TesisRepository } from '../tesis/tesis.repository.js';
import type { TesisService } from '../tesis/tesis.service.js';
import type { Usuario } from '../usuarios/usuario.entity.js';
import {
  DURACION_DEFENSA_MINUTOS,
  MAX_REPROGRAMACIONES_DEFENSA,
  NOTA_APROBATORIA,
} from './constantes.js';
import type { Defensa } from './defensa.entity.js';
import type { DefensasRepository } from './defensas.repository.js';
import type {
  ActualizarDefensaDto,
  CrearDefensaDto,
  ListarDefensasDto,
  NotaDefensaDto,
} from './dto/defensa.dto.js';
import { vistaDefensa } from './vistas.js';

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
  async listar(usuario: Usuario, consulta: ListarDefensasDto) {
    const [filas, total] = await this.repo.listarVisibles(usuario, consulta);

    return {
      datos: filas.map((defensa) => vistaDefensa(defensa, usuario)),
      total,
      pagina: consulta.pagina,
      limite: consulta.limite,
    };
  }

  async obtener(usuario: Usuario, id: string) {
    const defensa = await this.cargar(id);
    await this.servicioTesis.acceder(usuario, defensa.tesisId);
    return vistaDefensa(defensa, usuario);
  }

  private async cargar(id: string): Promise<Defensa> {
    const defensa = await this.repo.buscarCompleta(id);
    if (!defensa) throw new ErrorNoEncontrado('Defensa no encontrada');
    return defensa;
  }

  // ── Programación (administrador) ─────────────────────────────

  async programar(administrador: Usuario, dto: CrearDefensaDto) {
    const tesis = await this.tesis.buscarPorId(dto.tesisId);
    if (!tesis) throw new ErrorSolicitudInvalida('La tesis no existe');
    if (tesis.estado !== 'sustentacion') {
      throw new ErrorConflicto('La tesis debe estar en estado «sustentacion» (informe aprobado por el jurado)');
    }
    if (tesis.jurado.length !== TAMANO_TRIBUNAL) throw new ErrorConflicto('La tesis no tiene el tribunal completo');

    // El proyecto debe haber sido aprobado por el jurado: no basta con el estado de la tesis.
    const proyecto = await this.documentos.buscarPorTipo(tesis.id, 'proyecto');
    if (proyecto?.estado !== 'aprobado_jurado') {
      throw new ErrorConflicto('El proyecto debe estar aprobado por el jurado antes de programar la defensa');
    }

    const inicio = this.fechaFutura(dto.iniciaEn);

    const id = await this.repo.transaccion(async (tx) => {
      // Programar es poco frecuente: un candado global evita que dos defensas se crucen por una carrera.
      await tx.bloquearProgramacion();
      if (await tx.existeParaTesis(tesis.id)) {
        throw new ErrorConflicto('Esta tesis ya tiene una defensa programada');
      }
      await this.verificarChoqueJurado(tx, tesis.id, inicio);

      const guardada = await tx.crear({
        tesisId: tesis.id,
        iniciaEn: inicio,
        modalidad: dto.modalidad,
        lugar: dto.lugar.trim(),
        anotacion: dto.anotacion?.trim() ?? '',
        programadaPor: administrador.id,
      });
      return guardada.id;
    });
    return this.obtener(administrador, id);
  }

  async actualizar(administrador: Usuario, id: string, dto: ActualizarDefensaDto) {
    const defensa = await this.cargar(id);
    if (defensa.estado !== 'programada') throw new ErrorConflicto('La defensa ya se realizó');

    await this.repo.transaccion(async (tx) => {
      await tx.bloquearProgramacion();
      const actual = await tx.bloquear(id);
      if (!actual) throw new ErrorNoEncontrado('Defensa no encontrada');
      if (actual.estado !== 'programada') throw new ErrorConflicto('La defensa ya se realizó');

      if (dto.iniciaEn !== undefined) {
        const nuevaFecha = this.fechaFutura(dto.iniciaEn);
        if (nuevaFecha.getTime() !== actual.iniciaEn.getTime()) {
          if (actual.cantidadReprogramaciones >= MAX_REPROGRAMACIONES_DEFENSA) {
            throw new ErrorConflicto(
              `La defensa ya fue reprogramada ${MAX_REPROGRAMACIONES_DEFENSA} veces; no se puede cambiar la fecha otra vez`,
            );
          }
          actual.iniciaEn = nuevaFecha;
          actual.cantidadReprogramaciones += 1;
          await this.verificarChoqueJurado(tx, actual.tesisId, actual.iniciaEn, actual.id);
        }
      }
      if (dto.modalidad !== undefined) actual.modalidad = dto.modalidad;
      if (dto.lugar !== undefined) actual.lugar = dto.lugar.trim();
      if (dto.anotacion !== undefined) actual.anotacion = dto.anotacion.trim();
      await tx.guardar(actual);
    });
    return this.obtener(administrador, id);
  }

  async eliminar(id: string) {
    const defensa = await this.repo.buscarSimple(id);
    if (!defensa) throw new ErrorNoEncontrado('Defensa no encontrada');
    if (defensa.estado !== 'programada') throw new ErrorConflicto('La defensa ya se realizó');
    await this.repo.eliminar(defensa);
  }

  /**
   * Da la defensa por realizada. Lo hace coordinación o cualquier miembro del tribunal, y solo cuando
   * ya llegó la fecha. A partir de aquí el tribunal puede registrar la calificación final.
   */
  async realizar(usuario: Usuario, id: string) {
    const defensa = await this.cargar(id);
    const esDelTribunal = defensa.tesis.jurado.some((vinculo) => vinculo.juradoId === usuario.id);
    if (usuario.rol !== 'administrador' && !esDelTribunal) {
      throw new ErrorProhibido('Solo coordinación o el tribunal pueden dar la defensa por realizada');
    }

    await this.repo.transaccion(async (tx) => {
      const actual = await tx.bloquear(id);
      if (!actual) throw new ErrorNoEncontrado('Defensa no encontrada');
      if (actual.estado !== 'programada') throw new ErrorConflicto('La defensa ya se realizó');
      if (actual.iniciaEn.getTime() > Date.now()) {
        throw new ErrorConflicto('Aún no llega la fecha de la defensa');
      }
      actual.estado = 'realizada';
      actual.realizadaEn = new Date();
      await tx.guardar(actual);
    });
    return this.obtener(usuario, id);
  }

  // ── Acta ─────────────────────────────────────────────────────

  /**
   * Registra la calificación final de la defensa ya realizada (un miembro del tribunal o coordinación)
   * y cierra el acta. La nota va de 0 a 100, con un decimal como máximo; con 51 o más la tesis queda
   * `aprobada`, si no `desaprobada`.
   */
  async calificar(usuario: Usuario, id: string, dto: NotaDefensaDto) {
    if (Math.abs(dto.nota * 10 - Math.round(dto.nota * 10)) > 1e-9) {
      throw new ErrorSolicitudInvalida('La nota admite un decimal como máximo');
    }

    await this.repo.transaccion(async (tx, tesisTx) => {
      const defensa = await this.bloquearDefensa(tx, id);
      const jurado = await tesisTx.listarJurado(defensa.tesisId);
      if (usuario.rol !== 'administrador' && !jurado.some((miembro) => miembro.juradoId === usuario.id)) {
        throw new ErrorProhibido('Solo el tribunal o coordinación pueden calificar la defensa');
      }
      this.verificarActaAbierta(defensa);
      if (jurado.length !== TAMANO_TRIBUNAL) throw new ErrorConflicto('La tesis no tiene el tribunal completo');

      const tesis = await tesisTx.bloquearTesis(defensa.tesisId);
      if (!tesis) throw new ErrorNoEncontrado('Tesis no encontrada');
      if (tesis.estado !== 'sustentacion') throw new ErrorConflicto('La tesis ya no está en defensa');

      defensa.notaFinal = redondear1(dto.nota);
      defensa.observacionesFinales = dto.observaciones?.trim() ?? '';
      defensa.calificadaPor = usuario.id;
      defensa.cerradaEn = new Date();
      defensa.resultado = defensa.notaFinal >= NOTA_APROBATORIA ? 'aprobado' : 'desaprobado';
      await tx.guardar(defensa);

      tesis.estado = defensa.resultado === 'aprobado' ? 'aprobada' : 'desaprobada';
      await tesisTx.guardar(tesis);
    });
    return this.obtener(usuario, id);
  }

  private async bloquearDefensa(tx: DefensasRepository, id: string): Promise<Defensa> {
    const defensa = await tx.bloquear(id);
    if (!defensa) throw new ErrorNoEncontrado('Defensa no encontrada');
    return defensa;
  }

  private verificarActaAbierta(defensa: Defensa) {
    if (defensa.estado !== 'realizada') throw new ErrorConflicto('La defensa aún no se realiza');
    if (defensa.cerradaEn) throw new ErrorConflicto('El acta ya está cerrada');
  }

  // ── Reglas ───────────────────────────────────────────────────

  private fechaFutura(iso: string): Date {
    const fecha = new Date(iso);
    if (fecha.getTime() <= Date.now()) throw new ErrorSolicitudInvalida('La defensa debe programarse en el futuro');
    return fecha;
  }

  /** Ningún miembro del jurado puede tener otra defensa a menos de `DURACION_DEFENSA_MINUTOS`. */
  private async verificarChoqueJurado(tx: DefensasRepository, tesisId: string, inicio: Date, exceptoId?: string) {
    if (await tx.hayChoqueJurado(tesisId, inicio, exceptoId)) {
      throw new ErrorConflicto(
        `Un miembro del jurado ya tiene otra defensa con menos de ${DURACION_DEFENSA_MINUTOS / 60} horas de diferencia`,
      );
    }
  }
}
