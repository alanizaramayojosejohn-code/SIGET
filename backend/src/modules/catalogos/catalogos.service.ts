import { ErrorSolicitudInvalida, ErrorConflicto, ErrorNoEncontrado } from '../../core/http/errores.js';
import type { TesisRepository } from '../tesis/tesis.repository.js';
import type { CatalogosRepository } from './catalogos.repository.js';
import type {
  ActualizarLineaDto,
  ActualizarPeriodoDto,
  ConsultaLineas,
  CrearLineaDto,
  CrearPeriodoDto,
} from './dto/catalogo.dto.js';
import type { PeriodoAcademico } from './periodo-academico.entity.js';

const VIOLACION_UNICA_POSTGRES = '23505';
const esViolacionUnica = (error: unknown) => (error as { code?: string }).code === VIOLACION_UNICA_POSTGRES;

const vistaPeriodo = (periodo: PeriodoAcademico) => ({
  id: periodo.id,
  codigo: periodo.codigo,
  iniciaEn: periodo.iniciaEn,
  terminaEn: periodo.terminaEn,
  vigente: periodo.vigente,
});

/** Catálogos: líneas de investigación y periodos académicos. */
export class CatalogosService {
  constructor(
    private readonly repo: CatalogosRepository,
    private readonly tesis: TesisRepository,
  ) {}

  // ── Carreras y menciones ─────────────────────────────────────

  async listarCarreras() {
    const carreras = await this.repo.listarCarreras();
    return carreras.map((c) => ({
      id: c.id,
      nombre: c.nombre,
      menciones: c.menciones.map((m) => ({ id: m.id, nombre: m.nombre })),
    }));
  }

  // ── Líneas de investigación ──────────────────────────────────

  async listarLineas(consulta: ConsultaLineas) {
    const filas = await this.repo.listarLineas(consulta.activo);
    const conteos = await this.tesis.contarPorLineaAgrupado();
    return filas.map((linea) => ({
      id: linea.id,
      nombre: linea.nombre,
      activo: linea.activo,
      tesis: conteos.get(linea.nombre.toLowerCase()) ?? 0,
    }));
  }

  async crearLinea(dto: CrearLineaDto) {
    try {
      const guardada = await this.repo.crearLinea(dto.nombre);
      return {
        id: guardada.id,
        nombre: guardada.nombre,
        activo: guardada.activo,
        tesis: await this.tesis.contarPorLinea(guardada.nombre),
      };
    } catch (error) {
      if (esViolacionUnica(error)) throw new ErrorConflicto('Ya existe una línea con ese nombre');
      throw error;
    }
  }

  /** Renombrar una línea actualiza también las tesis que la usan, para no dejarlas huérfanas. */
  async actualizarLinea(id: string, dto: ActualizarLineaDto) {
    const linea = await this.repo.buscarLinea(id);
    if (!linea) throw new ErrorNoEncontrado('Línea no encontrada');

    try {
      await this.repo.transaccion(async (tx, tesisTx) => {
        if (dto.nombre !== undefined && dto.nombre !== linea.nombre) {
          await tesisTx.renombrarLinea(linea.nombre, dto.nombre);
          linea.nombre = dto.nombre;
        }
        if (dto.activo !== undefined) linea.activo = dto.activo;
        await tx.guardarLinea(linea);
      });
    } catch (error) {
      if (esViolacionUnica(error)) throw new ErrorConflicto('Ya existe una línea con ese nombre');
      throw error;
    }
    return {
      id: linea.id,
      nombre: linea.nombre,
      activo: linea.activo,
      tesis: await this.tesis.contarPorLinea(linea.nombre),
    };
  }

  /** Solo se borra una línea sin tesis; si tiene, se desactiva. */
  async eliminarLinea(id: string) {
    const linea = await this.repo.buscarLinea(id);
    if (!linea) throw new ErrorNoEncontrado('Línea no encontrada');
    if (await this.tesis.contarPorLinea(linea.nombre)) {
      throw new ErrorConflicto('Hay tesis en esta línea: desactívala en lugar de borrarla');
    }
    await this.repo.eliminarLinea(linea);
  }

  // ── Periodos académicos ──────────────────────────────────────

  async listarPeriodos() {
    const filas = await this.repo.listarPeriodos();
    return filas.map(vistaPeriodo);
  }

  async crearPeriodo(dto: CrearPeriodoDto) {
    this.validarFechas(dto.iniciaEn, dto.terminaEn);
    try {
      const guardado = await this.repo.transaccion(async (tx) => {
        if (dto.vigente) await tx.quitarVigencia();
        return tx.crearPeriodo({
          codigo: dto.codigo,
          iniciaEn: dto.iniciaEn,
          terminaEn: dto.terminaEn,
          vigente: dto.vigente ?? false,
        });
      });
      return vistaPeriodo(guardado);
    } catch (error) {
      if (esViolacionUnica(error)) throw new ErrorConflicto('Ese periodo ya existe');
      throw error;
    }
  }

  async actualizarPeriodo(id: string, dto: ActualizarPeriodoDto) {
    const periodo = await this.repo.buscarPeriodo(id);
    if (!periodo) throw new ErrorNoEncontrado('Periodo no encontrado');
    const iniciaEn = dto.iniciaEn ?? periodo.iniciaEn;
    const terminaEn = dto.terminaEn ?? periodo.terminaEn;
    this.validarFechas(iniciaEn, terminaEn);

    await this.repo.transaccion(async (tx) => {
      if (dto.vigente === true && !periodo.vigente) await tx.quitarVigencia();
      periodo.iniciaEn = iniciaEn;
      periodo.terminaEn = terminaEn;
      if (dto.vigente !== undefined) periodo.vigente = dto.vigente;
      await tx.guardarPeriodo(periodo);
    });
    return vistaPeriodo(periodo);
  }

  private validarFechas(iniciaEn: string, terminaEn: string) {
    if (terminaEn <= iniciaEn) throw new ErrorSolicitudInvalida('La fecha de fin debe ser posterior a la de inicio');
  }
}
