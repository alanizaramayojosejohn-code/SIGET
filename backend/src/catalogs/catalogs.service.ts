import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { Thesis } from '../theses/thesis.entity.js';
import { AcademicPeriod } from './academic-period.entity.js';
import type { CreateLineDto, CreatePeriodDto, ListLinesQuery, UpdateLineDto, UpdatePeriodDto } from './dto/catalog.dto.js';
import { ResearchLine } from './research-line.entity.js';

const POSTGRES_UNIQUE_VIOLATION = '23505';
const isUniqueViolation = (error: unknown) => (error as { code?: string }).code === POSTGRES_UNIQUE_VIOLATION;

/** Cuántas tesis usan una línea (la tesis guarda el nombre de la línea, no su id). */
const usageOf = (theses: Repository<Thesis>, name: string) =>
  theses.createQueryBuilder('t').where('lower(btrim(t.line)) = lower(btrim(:name))', { name }).getCount();

const periodView = (p: AcademicPeriod) => ({
  id: p.id,
  code: p.code,
  startsOn: p.startsOn,
  endsOn: p.endsOn,
  current: p.current,
});

@Injectable()
export class CatalogsService {
  constructor(
    @InjectRepository(ResearchLine) private readonly lines: Repository<ResearchLine>,
    @InjectRepository(AcademicPeriod) private readonly periods: Repository<AcademicPeriod>,
    @InjectRepository(Thesis) private readonly theses: Repository<Thesis>,
    private readonly db: DataSource,
  ) {}

  // ── Líneas de investigación ──────────────────────────────────

  /** Líneas en orden alfabético, con cuántas tesis usan cada una. */
  async listLines(query: ListLinesQuery) {
    const rows = await this.lines.find({
      where: query.active === undefined ? {} : { active: query.active },
      order: { name: 'ASC' },
    });
    const counts: { line: string; n: number }[] = await this.theses
      .createQueryBuilder('t')
      .select('lower(btrim(t.line))', 'line')
      .addSelect('count(*)::int', 'n')
      .groupBy('lower(btrim(t.line))')
      .getRawMany();
    const byName = new Map(counts.map((c) => [c.line, c.n]));
    return rows.map((l) => ({ id: l.id, name: l.name, active: l.active, theses: byName.get(l.name.toLowerCase()) ?? 0 }));
  }

  async createLine(dto: CreateLineDto) {
    try {
      const saved = await this.lines.save(this.lines.create({ name: dto.name }));
      return { id: saved.id, name: saved.name, active: saved.active, theses: await usageOf(this.theses, saved.name) };
    } catch (error) {
      if (isUniqueViolation(error)) throw new ConflictException('Ya existe una línea con ese nombre');
      throw error;
    }
  }

  /** Renombrar una línea actualiza también las tesis que la usan, para no dejarlas huérfanas. */
  async updateLine(id: string, dto: UpdateLineDto) {
    const line = await this.lines.findOneBy({ id });
    if (!line) throw new NotFoundException('Línea no encontrada');

    try {
      await this.db.transaction(async (tx) => {
        if (dto.name !== undefined && dto.name !== line.name) {
          await tx
            .createQueryBuilder()
            .update(Thesis)
            .set({ line: dto.name })
            .where('lower(btrim(line)) = lower(btrim(:old))', { old: line.name })
            .execute();
          line.name = dto.name;
        }
        if (dto.active !== undefined) line.active = dto.active;
        await tx.save(line);
      });
    } catch (error) {
      if (isUniqueViolation(error)) throw new ConflictException('Ya existe una línea con ese nombre');
      throw error;
    }
    return { id: line.id, name: line.name, active: line.active, theses: await usageOf(this.theses, line.name) };
  }

  /** Solo se borra una línea sin tesis; si tiene, se desactiva. */
  async removeLine(id: string) {
    const line = await this.lines.findOneBy({ id });
    if (!line) throw new NotFoundException('Línea no encontrada');
    if (await usageOf(this.theses, line.name)) {
      throw new ConflictException('Hay tesis en esta línea: desactívala en lugar de borrarla');
    }
    await this.lines.remove(line);
  }

  // ── Periodos académicos ──────────────────────────────────────

  async listPeriods() {
    const rows = await this.periods.find({ order: { startsOn: 'DESC' } });
    return rows.map(periodView);
  }

  async createPeriod(dto: CreatePeriodDto) {
    this.assertDates(dto.startsOn, dto.endsOn);
    try {
      const saved = await this.db.transaction(async (tx) => {
        if (dto.current) await tx.update(AcademicPeriod, { current: true }, { current: false });
        return tx.save(
          tx.create(AcademicPeriod, { code: dto.code, startsOn: dto.startsOn, endsOn: dto.endsOn, current: dto.current ?? false }),
        );
      });
      return periodView(saved);
    } catch (error) {
      if (isUniqueViolation(error)) throw new ConflictException('Ese periodo ya existe');
      throw error;
    }
  }

  async updatePeriod(id: string, dto: UpdatePeriodDto) {
    const period = await this.periods.findOneBy({ id });
    if (!period) throw new NotFoundException('Periodo no encontrado');
    const startsOn = dto.startsOn ?? period.startsOn;
    const endsOn = dto.endsOn ?? period.endsOn;
    this.assertDates(startsOn, endsOn);

    await this.db.transaction(async (tx) => {
      if (dto.current === true && !period.current) {
        await tx.update(AcademicPeriod, { current: true }, { current: false });
      }
      period.startsOn = startsOn;
      period.endsOn = endsOn;
      if (dto.current !== undefined) period.current = dto.current;
      await tx.save(period);
    });
    return periodView(period);
  }

  private assertDates(startsOn: string, endsOn: string) {
    if (endsOn <= startsOn) throw new BadRequestException('La fecha de fin debe ser posterior a la de inicio');
  }
}
