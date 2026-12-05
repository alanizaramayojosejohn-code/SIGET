import { DataSource, Repository } from 'typeorm';
import { BadRequestError, ConflictError, NotFoundError } from '../../core/http/errors.js';
import type { PeriodoAcademico } from '../../catalogs/academic-period.entity.js';
import type {
  ActualizarLineaDto,
  ActualizarPeriodoDto,
  ConsultaLineas,
  CrearLineaDto,
  CrearPeriodoDto,
} from './dto/catalogo.dto.js';
import type { LineaInvestigacion } from '../../catalogs/research-line.entity.js';
import { Tesis } from '../../theses/thesis.entity.js';

const VIOLACION_UNICA_POSTGRES = '23505';
const esViolacionUnica = (error: unknown) => (error as { code?: string }).code === VIOLACION_UNICA_POSTGRES;

/** Cuántas tesis usan una línea (la tesis guarda el nombre de la línea, no su id). */
const usoDe = (tesis: Repository<Tesis>, nombre: string) =>
  tesis.createQueryBuilder('t').where('lower(btrim(t.linea)) = lower(btrim(:nombre))', { nombre }).getCount();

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
    private readonly lineas: Repository<LineaInvestigacion>,
    private readonly periodos: Repository<PeriodoAcademico>,
    private readonly tesis: Repository<Tesis>,
    private readonly db: DataSource,
  ) {}

  // ── Líneas de investigación ──────────────────────────────────

  async listarLineas(consulta: ConsultaLineas) {
    const filas = await this.lineas.find({
      where: consulta.activo === undefined ? {} : { activo: consulta.activo },
      order: { nombre: 'ASC' },
    });
    const conteos: { line: string; n: number }[] = await this.tesis
      .createQueryBuilder('t')
      .select('lower(btrim(t.linea))', 'line')
      .addSelect('count(*)::int', 'n')
      .groupBy('lower(btrim(t.linea))')
      .getRawMany();
    const porNombre = new Map(conteos.map((conteo) => [conteo.line, conteo.n]));
    return filas.map((linea) => ({
      id: linea.id,
      nombre: linea.nombre,
      activo: linea.activo,
      tesis: porNombre.get(linea.nombre.toLowerCase()) ?? 0,
    }));
  }

  async crearLinea(dto: CrearLineaDto) {
    try {
      const guardada = await this.lineas.save(this.lineas.create({ nombre: dto.nombre }));
      return {
        id: guardada.id,
        nombre: guardada.nombre,
        activo: guardada.activo,
        tesis: await usoDe(this.tesis, guardada.nombre),
      };
    } catch (error) {
      if (esViolacionUnica(error)) throw new ConflictError('Ya existe una línea con ese nombre');
      throw error;
    }
  }

  /** Renombrar una línea actualiza también las tesis que la usan, para no dejarlas huérfanas. */
  async actualizarLinea(id: string, dto: ActualizarLineaDto) {
    const linea = await this.lineas.findOneBy({ id });
    if (!linea) throw new NotFoundError('Línea no encontrada');

    try {
      await this.db.transaction(async (tx) => {
        if (dto.nombre !== undefined && dto.nombre !== linea.nombre) {
          await tx
            .createQueryBuilder()
            .update(Tesis)
            .set({ linea: dto.nombre })
            .where('lower(btrim(line)) = lower(btrim(:old))', { old: linea.nombre })
            .execute();
          linea.nombre = dto.nombre;
        }
        if (dto.activo !== undefined) linea.activo = dto.activo;
        await tx.save(linea);
      });
    } catch (error) {
      if (esViolacionUnica(error)) throw new ConflictError('Ya existe una línea con ese nombre');
      throw error;
    }
    return {
      id: linea.id,
      nombre: linea.nombre,
      activo: linea.activo,
      tesis: await usoDe(this.tesis, linea.nombre),
    };
  }

  /** Solo se borra una línea sin tesis; si tiene, se desactiva. */
  async eliminarLinea(id: string) {
    const linea = await this.lineas.findOneBy({ id });
    if (!linea) throw new NotFoundError('Línea no encontrada');
    if (await usoDe(this.tesis, linea.nombre)) {
      throw new ConflictError('Hay tesis en esta línea: desactívala en lugar de borrarla');
    }
    await this.lineas.remove(linea);
  }

  // ── Periodos académicos ──────────────────────────────────────

  async listarPeriodos() {
    const filas = await this.periodos.find({ order: { iniciaEn: 'DESC' } });
    return filas.map(vistaPeriodo);
  }

  async crearPeriodo(dto: CrearPeriodoDto) {
    this.validarFechas(dto.iniciaEn, dto.terminaEn);
    try {
      const guardado = await this.db.transaction(async (tx) => {
        if (dto.vigente) await tx.update(this.periodos.target, { vigente: true }, { vigente: false });
        return tx.save(
          tx.create(this.periodos.target, {
            codigo: dto.codigo,
            iniciaEn: dto.iniciaEn,
            terminaEn: dto.terminaEn,
            vigente: dto.vigente ?? false,
          }),
        );
      });
      return vistaPeriodo(guardado);
    } catch (error) {
      if (esViolacionUnica(error)) throw new ConflictError('Ese periodo ya existe');
      throw error;
    }
  }

  async actualizarPeriodo(id: string, dto: ActualizarPeriodoDto) {
    const periodo = await this.periodos.findOneBy({ id });
    if (!periodo) throw new NotFoundError('Periodo no encontrado');
    const iniciaEn = dto.iniciaEn ?? periodo.iniciaEn;
    const terminaEn = dto.terminaEn ?? periodo.terminaEn;
    this.validarFechas(iniciaEn, terminaEn);

    await this.db.transaction(async (tx) => {
      if (dto.vigente === true && !periodo.vigente) {
        await tx.update(this.periodos.target, { vigente: true }, { vigente: false });
      }
      periodo.iniciaEn = iniciaEn;
      periodo.terminaEn = terminaEn;
      if (dto.vigente !== undefined) periodo.vigente = dto.vigente;
      await tx.save(periodo);
    });
    return vistaPeriodo(periodo);
  }

  private validarFechas(iniciaEn: string, terminaEn: string) {
    if (terminaEn <= iniciaEn) throw new BadRequestError('La fecha de fin debe ser posterior a la de inicio');
  }
}
