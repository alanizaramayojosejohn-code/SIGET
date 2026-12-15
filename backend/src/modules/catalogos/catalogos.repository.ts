import { DataSource, EntityManager } from 'typeorm';
import { TesisRepository } from '../tesis/tesis.repository.js';
import { Carrera } from './carrera.entity.js';
import { LineaInvestigacion } from './linea-investigacion.entity.js';
import { PeriodoAcademico } from './periodo-academico.entity.js';

/** Acceso a datos de los catálogos: líneas de investigación y periodos académicos. */
export class CatalogosRepository {
  constructor(
    private readonly db: DataSource,
    private readonly manager: EntityManager = db.manager,
  ) {}

  /** Ejecuta `trabajo` en una transacción; recibe los repositorios de catálogos y de tesis ligados a ella. */
  transaccion<T>(trabajo: (catalogos: CatalogosRepository, tesis: TesisRepository) => Promise<T>): Promise<T> {
    return this.db.transaction((tx) => trabajo(new CatalogosRepository(this.db, tx), new TesisRepository(this.db, tx)));
  }

  // ── Líneas de investigación ──────────────────────────────────

  listarLineas(activo?: boolean): Promise<LineaInvestigacion[]> {
    return this.manager.find(LineaInvestigacion, {
      where: activo === undefined ? {} : { activo },
      order: { nombre: 'ASC' },
    });
  }

  buscarLinea(id: string): Promise<LineaInvestigacion | null> {
    return this.manager.findOneBy(LineaInvestigacion, { id });
  }

  crearLinea(nombre: string): Promise<LineaInvestigacion> {
    return this.manager.save(this.manager.create(LineaInvestigacion, { nombre }));
  }

  guardarLinea(linea: LineaInvestigacion): Promise<LineaInvestigacion> {
    return this.manager.save(linea);
  }

  async eliminarLinea(linea: LineaInvestigacion): Promise<void> {
    await this.manager.remove(linea);
  }

  // ── Carreras y menciones ─────────────────────────────────────

  /** Carreras activas con sus menciones activas, ordenadas por nombre. */
  async listarCarreras(): Promise<Carrera[]> {
    const carreras = await this.manager.find(Carrera, {
      where: { activo: true },
      relations: { menciones: true },
      order: { nombre: 'ASC' },
    });
    for (const carrera of carreras) {
      carrera.menciones = carrera.menciones.filter((m) => m.activo).sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
    }
    return carreras;
  }

  // ── Periodos académicos ──────────────────────────────────────

  listarPeriodos(): Promise<PeriodoAcademico[]> {
    return this.manager.find(PeriodoAcademico, { order: { iniciaEn: 'DESC' } });
  }

  buscarPeriodo(id: string): Promise<PeriodoAcademico | null> {
    return this.manager.findOneBy(PeriodoAcademico, { id });
  }

  /** Quita la marca de vigente a todos los periodos (solo uno puede serlo). */
  async quitarVigencia(): Promise<void> {
    await this.manager.update(PeriodoAcademico, { vigente: true }, { vigente: false });
  }

  crearPeriodo(datos: Partial<PeriodoAcademico>): Promise<PeriodoAcademico> {
    return this.manager.save(this.manager.create(PeriodoAcademico, datos));
  }

  guardarPeriodo(periodo: PeriodoAcademico): Promise<PeriodoAcademico> {
    return this.manager.save(periodo);
  }
}
