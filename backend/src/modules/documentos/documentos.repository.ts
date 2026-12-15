import { DataSource, EntityManager } from 'typeorm';
import { v7 as uuidv7 } from 'uuid';
import { Task } from '../asignaciones/tarea.entity.js';
import { MiembroJurado } from '../tesis/miembro-jurado.entity.js';
import { Tesis } from '../tesis/tesis.entity.js';
import { AvanceDocumento } from './avance.entity.js';
import type { TipoDocumento } from './constantes.js';
import { DocumentoTesis } from './documento.entity.js';
import { EnvioFormal } from './envio.entity.js';
import { ObservacionAvance } from './observacion-avance.entity.js';
import { VotoEnvio } from './voto-envio.entity.js';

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
      .leftJoinAndSelect('d.envios', 'de')
      .leftJoinAndSelect('de.votos', 'dv')
      .leftJoinAndSelect('dv.actor', 'dva')
      .where('d.thesisId = :tesisId', { tesisId })
      .orderBy('d.tipo', 'ASC')
      .addOrderBy('a.version', 'ASC')
      .addOrderBy('de.version', 'ASC')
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
      relations: { avances: OBSERVACIONES_DE_AVANCE, envios: { votos: { actor: true } } },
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

  // ── Envíos formales y votos de los tribunales ────────────────

  /** Último envío formal de la etapa (mayor versión), o `null` si nunca se envió. */
  ultimoEnvio(documentoId: string): Promise<EnvioFormal | null> {
    return this.manager.findOne(EnvioFormal, {
      where: { documentId: documentoId },
      order: { version: 'DESC' },
      relations: { votos: { actor: true } },
    });
  }

  /** Toma el envío con candado de escritura para serializar los votos. */
  bloquearEnvio(id: string): Promise<EnvioFormal | null> {
    return this.manager.findOne(EnvioFormal, { where: { id }, lock: { mode: 'pessimistic_write' } });
  }

  /** ¿Este avance ya se envió formalmente alguna vez? */
  avanceYaEnviado(avanceId: string): Promise<boolean> {
    return this.manager.existsBy(EnvioFormal, { advanceId: avanceId });
  }

  async ultimaVersionEnvio(documentoId: string): Promise<number> {
    return (await this.manager.maximum(EnvioFormal, 'version', { documentId: documentoId })) ?? 0;
  }

  crearEnvio(datos: Partial<EnvioFormal>): Promise<EnvioFormal> {
    return this.manager.save(this.manager.create(EnvioFormal, datos));
  }

  /**
   * Guarda solo el estado del envío. No se usa `save`: el envío llega con `votos` ya cargados y
   * TypeORM descartaría los votos insertados después de cargarlo (el que cierra la ronda).
   */
  async guardarEnvio(envio: EnvioFormal): Promise<EnvioFormal> {
    await this.manager.update(EnvioFormal, envio.id, { estado: envio.estado });
    return envio;
  }

  async agregarVoto(datos: Partial<VotoEnvio>): Promise<void> {
    await this.manager.save(this.manager.create(VotoEnvio, datos));
  }

  haVotado(envioId: string, actorId: string): Promise<boolean> {
    return this.manager.existsBy(VotoEnvio, { submissionId: envioId, actorId });
  }

  votosDe(envioId: string): Promise<VotoEnvio[]> {
    return this.manager.find(VotoEnvio, { where: { submissionId: envioId } });
  }

  // ── Datos de otros módulos que el flujo necesita en la misma transacción ──

  /** Miembros vigentes del tribunal (se lee dentro de la transacción del voto). */
  miembrosJurado(tesisId: string): Promise<MiembroJurado[]> {
    return this.manager.find(MiembroJurado, { where: { tesisId } });
  }

  buscarTarea(id: string): Promise<Task | null> {
    return this.manager.findOne(Task, { where: { id } });
  }

  /** Entrega programada con candado, para cambiar su estado junto con el avance. */
  bloquearTarea(id: string): Promise<Task | null> {
    return this.manager.findOne(Task, { where: { id }, lock: { mode: 'pessimistic_write' } });
  }

  async guardarTarea(tarea: Task): Promise<void> {
    await this.manager.save(tarea);
  }

  /** Último avance que responde a la entrega programada. */
  ultimoAvanceDeTarea(tareaId: string): Promise<AvanceDocumento | null> {
    return this.manager.findOne(AvanceDocumento, {
      where: { taskId: tareaId },
      order: { createdAt: 'DESC', id: 'DESC' },
    });
  }

  guardarAvance(avance: AvanceDocumento): Promise<AvanceDocumento> {
    return this.manager.save(avance);
  }

  /** ¿La entrega programada existe y pertenece a la tesis? */
  tareaPerteneceATesis(tareaId: string, tesisId: string): Promise<boolean> {
    return this.manager.existsBy(Task, { id: tareaId, thesisId: tesisId });
  }

  /** Cambia el estado de la tesis; debe compartir transacción con el cambio del documento. */
  async cambiarEstadoTesis(tesisId: string, estado: Tesis['estado']): Promise<void> {
    await this.manager.update(Tesis, { id: tesisId }, { estado });
  }
}
