import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { Tesis } from '../theses/thesis.entity.js';
import { PeriodoAcademico } from './academic-period.entity.js';
import type {
  ActualizarLineaDto,
  ActualizarPeriodoDto,
  ConsultaLineas,
  CrearLineaDto,
  CrearPeriodoDto,
} from './dto/catalog.dto.js';
import { LineaInvestigacion } from './research-line.entity.js';

const POSTGRES_UNIQUE_VIOLATION = '23505';
const isUniqueViolation = (error: unknown) => (error as { code?: string }).code === POSTGRES_UNIQUE_VIOLATION;

/** Cuántas tesis usan una línea (la tesis guarda el nombre de la línea, no su id). */
const usoDe = (tesis: Repository<Tesis>, nombre: string) =>
  tesis.createQueryBuilder('t').where('lower(btrim(t.linea)) = lower(btrim(:nombre))', { nombre }).getCount();

const vistaPeriodo = (p: PeriodoAcademico) => ({
  id: p.id,
  codigo: p.codigo,
  iniciaEn: p.iniciaEn,
  terminaEn: p.terminaEn,
  vigente: p.vigente,
});

@Injectable()
export class CatalogosService {
  constructor(
    @InjectRepository(LineaInvestigacion) private readonly lineas: Repository<LineaInvestigacion>,
    @InjectRepository(PeriodoAcademico) private readonly periodos: Repository<PeriodoAcademico>,
    @InjectRepository(Tesis) private readonly tesis: Repository<Tesis>,
    private readonly db: DataSource,
  ) {}

  // ── Líneas de investigación ──────────────────────────────────

  /** Líneas en orden alfabético, con cuántas tesis usan cada una. */
  async listarLineas(query: ConsultaLineas) {
    const filas = await this.lineas.find({
      where: query.activo === undefined ? {} : { activo: query.activo },
      order: { nombre: 'ASC' },
    });
    const conteos: { line: string; n: number }[] = await this.tesis
      .createQueryBuilder('t')
      .select('lower(btrim(t.linea))', 'line')
      .addSelect('count(*)::int', 'n')
      .groupBy('lower(btrim(t.linea))')
      .getRawMany();
    const porNombre = new Map(conteos.map((c) => [c.line, c.n]));
    return filas.map((l) => ({
      id: l.id,
      nombre: l.nombre,
      activo: l.activo,
      tesis: porNombre.get(l.nombre.toLowerCase()) ?? 0,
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
      if (isUniqueViolation(error)) throw new ConflictException('Ya existe una línea con ese nombre');
      throw error;
    }
  }

  /** Renombrar una línea actualiza también las tesis que la usan, para no dejarlas huérfanas. */
  async actualizarLinea(id: string, dto: ActualizarLineaDto) {
    const linea = await this.lineas.findOneBy({ id });
    if (!linea) throw new NotFoundException('Línea no encontrada');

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
      if (isUniqueViolation(error)) throw new ConflictException('Ya existe una línea con ese nombre');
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
    if (!linea) throw new NotFoundException('Línea no encontrada');
    if (await usoDe(this.tesis, linea.nombre)) {
      throw new ConflictException('Hay tesis en esta línea: desactívala en lugar de borrarla');
    }
    await this.lineas.remove(linea);
  }

  // ── Periodos académicos ──────────────────────────────────────

  async listarPeriodos() {
    const filas = await this.periodos.find({ order: { iniciaEn: 'DESC' } });
    return filas.map(vistaPeriodo);
  }

  async crearPeriodo(dto: CrearPeriodoDto) {
    this.assertFechas(dto.iniciaEn, dto.terminaEn);
    try {
      const guardado = await this.db.transaction(async (tx) => {
        if (dto.vigente) await tx.update(PeriodoAcademico, { vigente: true }, { vigente: false });
        return tx.save(
          tx.create(PeriodoAcademico, {
            codigo: dto.codigo,
            iniciaEn: dto.iniciaEn,
            terminaEn: dto.terminaEn,
            vigente: dto.vigente ?? false,
          }),
        );
      });
      return vistaPeriodo(guardado);
    } catch (error) {
      if (isUniqueViolation(error)) throw new ConflictException('Ese periodo ya existe');
      throw error;
    }
  }

  async actualizarPeriodo(id: string, dto: ActualizarPeriodoDto) {
    const periodo = await this.periodos.findOneBy({ id });
    if (!periodo) throw new NotFoundException('Periodo no encontrado');
    const iniciaEn = dto.iniciaEn ?? periodo.iniciaEn;
    const terminaEn = dto.terminaEn ?? periodo.terminaEn;
    this.assertFechas(iniciaEn, terminaEn);

    await this.db.transaction(async (tx) => {
      if (dto.vigente === true && !periodo.vigente) {
        await tx.update(PeriodoAcademico, { vigente: true }, { vigente: false });
      }
      periodo.iniciaEn = iniciaEn;
      periodo.terminaEn = terminaEn;
      if (dto.vigente !== undefined) periodo.vigente = dto.vigente;
      await tx.save(periodo);
    });
    return vistaPeriodo(periodo);
  }

  private assertFechas(iniciaEn: string, terminaEn: string) {
    if (terminaEn <= iniciaEn) throw new BadRequestException('La fecha de fin debe ser posterior a la de inicio');
  }
}
