import { DataSource, EntityManager } from 'typeorm';
import { v7 as uuidv7 } from 'uuid';
import { Task } from '../asignaciones/tarea.entity.js';
import { Tesis } from '../tesis/tesis.entity.js';
import { AvanceDocumento } from './avance.entity.js';
import type { TipoDocumento } from './constantes.js';
import { DictamenDocumento } from './dictamen.entity.js';
import { DocumentoTesis } from './documento.entity.js';
import { ObservacionAvance } from './observacion-avance.entity.js';

/** Relaciones con las que se arma la vista de un avance. */
const OBSERVACIONES_DE_AVANCE = { observations: { author: true, resolver: true } } as const;

/**
 * Acceso a datos de documentos de etapa, avances, observaciones y dictámenes.
 * Es la única capa de este módulo que habla con TypeORM.
 */
export class DocumentosRepository {
  constructor(
    private readonly db: DataSource,
    private readonly manager: EntityManager = db.manager,
  ) {}

  /** Ejecuta `trabajo` en una transacción; recibe un repositorio ligado a ella. */
  transaccion<T>(trabajo: (repo: DocumentosRepository) => Promise<T>): Promise<T> {
    return this.db.transaction((tx) => trabajo(new DocumentosRepository(this.db, tx)));
  }

  // ── Documentos ───────────────────────────────────────────────

  /** Documentos de la tesis con avances, observaciones y dictámenes, ordenados por tipo y versión. */
  listarDeTesis(tesisId: string): Promise<DocumentoTesis[]> {
    return this.manager
      .getRepository(DocumentoTesis)
      .createQueryBuilder('d')
      .leftJoinAndSelect('d.avances', 'a')
      .leftJoinAndSelect('a.observations', 'o')
      .leftJoinAndSelect('o.author', 'oa')
      .leftJoinAndSelect('o.resolver', 'or')
      .leftJoinAndSelect('d.dictamenes', 'dd')
      .leftJoinAndSelect('dd.actor', 'da')
      .where('d.thesisId = :tesisId', { tesisId })
      .orderBy('d.tipo', 'ASC')
      .addOrderBy('a.version', 'ASC')
      .getMany();
  }

  /** Documento de una etapa (sin relaciones), o `null`. */
  buscarPorTipo(tesisId: string, tipo: TipoDocumento): Promise<DocumentoTesis | null> {
    return this.manager.findOne(DocumentoTesis, { where: { thesisId: tesisId, tipo } });
  }

  /** Documento con todos sus avances, observaciones y dictámenes, o `null`. */
  buscarCompleto(id: string): Promise<DocumentoTesis | null> {
    return this.manager.findOne(DocumentoTesis, {
      where: { id },
      relations: { avances: OBSERVACIONES_DE_AVANCE, dictamenes: { actor: true } },
    });
  }

  /** Toma el documento con candado de escritura para serializar cambios de estado. */
  bloquear(id: string): Promise<DocumentoTesis | null> {
    return this.manager.findOne(DocumentoTesis, { where: { id }, lock: { mode: 'pessimistic_write' } });
  }

  guardar(documento: DocumentoTesis): Promise<DocumentoTesis> {
    return this.manager.save(documento);
  }

  /** Crea el documento de la etapa si todavía no existe (idempotente). */
  async abrirDocumento(tesisId: string, tipo: TipoDocumento): Promise<void> {
    await this.manager.query(
      `INSERT INTO "thesis_documents" ("id", "thesis_id", "type", "status")
       VALUES ($1, $2, $3, 'en_desarrollo')
       ON CONFLICT ("thesis_id", "type") DO NOTHING`,
      [uuidv7(), tesisId, tipo],
    );
  }

  // ── Avances ──────────────────────────────────────────────────

  listarAvances(documentoId: string): Promise<AvanceDocumento[]> {
    return this.manager.find(AvanceDocumento, {
      where: { documentId: documentoId },
      relations: OBSERVACIONES_DE_AVANCE,
      order: { version: 'ASC' },
    });
  }

  async ultimaVersion(documentoId: string): Promise<number> {
    return (await this.manager.maximum(AvanceDocumento, 'version', { documentId: documentoId })) ?? 0;
  }

  crearAvance(datos: Partial<AvanceDocumento>): Promise<AvanceDocumento> {
    return this.manager.save(this.manager.create(AvanceDocumento, datos));
  }

  /** Avance con sus observaciones (autor y quien las resolvió), o `null`. */
  buscarAvance(id: string): Promise<AvanceDocumento | null> {
    return this.manager.findOne(AvanceDocumento, { where: { id }, relations: OBSERVACIONES_DE_AVANCE });
  }

  /** Avance con su documento y la tesis completa (para comprobar acceso al descargar). */
  buscarAvanceConTesisCompleta(id: string): Promise<AvanceDocumento | null> {
    return this.manager.findOne(AvanceDocumento, {
      where: { id },
      relations: { document: { thesis: { tutores: { tutor: true }, jurado: { jurado: true }, estudiante: true } } },
    });
  }

  /** Avance con su documento y la tesis con tutores y jurado (para validar quién puede observar). */
  buscarAvanceConTesis(id: string): Promise<AvanceDocumento | null> {
    return this.manager.findOne(AvanceDocumento, {
      where: { id },
      relations: { document: { thesis: { tutores: { tutor: true }, jurado: { jurado: true } } } },
    });
  }

  // ── Observaciones ────────────────────────────────────────────

  /** Guarda la observación y la devuelve con autor y resolutor cargados. */
  async guardarObservacion(observacion: ObservacionAvance): Promise<ObservacionAvance> {
    const guardada = await this.manager.save(observacion);
    return (await this.buscarObservacion(guardada.id))!;
  }

  crearObservacion(datos: Partial<ObservacionAvance>): Promise<ObservacionAvance> {
    return this.guardarObservacion(this.manager.create(ObservacionAvance, datos));
  }

  /** Alta sin releer (dentro de transacciones). */
  async agregarObservacion(datos: Partial<ObservacionAvance>): Promise<void> {
    await this.manager.save(this.manager.create(ObservacionAvance, datos));
  }

  buscarObservacion(id: string): Promise<ObservacionAvance | null> {
    return this.manager.findOne(ObservacionAvance, { where: { id }, relations: { author: true, resolver: true } });
  }

  listarObservaciones(avanceId: string): Promise<ObservacionAvance[]> {
    return this.manager.find(ObservacionAvance, {
      where: { advanceId: avanceId },
      relations: { author: true, resolver: true },
      order: { createdAt: 'ASC' },
    });
  }

  /** Observación con su avance, documento y tesis (tutores y jurado), para decidir quién puede cambiarla. */
  buscarObservacionConTesis(id: string): Promise<ObservacionAvance | null> {
    return this.manager.findOne(ObservacionAvance, {
      where: { id },
      relations: {
        author: true,
        resolver: true,
        advance: { document: { thesis: { tutores: true, jurado: true } } },
      },
    });
  }

  // ── Dictámenes ───────────────────────────────────────────────

  async agregarDictamen(datos: Partial<DictamenDocumento>): Promise<void> {
    await this.manager.save(this.manager.create(DictamenDocumento, datos));
  }

  haVotadoJurado(avanceId: string, actorId: string): Promise<boolean> {
    return this.manager.existsBy(DictamenDocumento, { advanceId: avanceId, stage: 'jurado', actorId });
  }

  votosJurado(avanceId: string): Promise<DictamenDocumento[]> {
    return this.manager.find(DictamenDocumento, { where: { advanceId: avanceId, stage: 'jurado' } });
  }

  // ── Datos de otros módulos que el flujo necesita en la misma transacción ──

  /** ¿La entrega programada existe y pertenece a la tesis? */
  tareaPerteneceATesis(tareaId: string, tesisId: string): Promise<boolean> {
    return this.manager.existsBy(Task, { id: tareaId, thesisId: tesisId });
  }

  /** Cambia el estado de la tesis; debe compartir transacción con el cambio del documento. */
  async cambiarEstadoTesis(tesisId: string, estado: Tesis['estado']): Promise<void> {
    await this.manager.update(Tesis, { id: tesisId }, { estado });
  }
}
