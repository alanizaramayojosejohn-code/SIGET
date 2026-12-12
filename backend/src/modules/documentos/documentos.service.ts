import type { Readable } from 'node:stream';
import { v7 as uuidv7 } from 'uuid';
import { BadRequestError, ConflictError, ForbiddenError, NotFoundError } from '../../core/http/errors.js';
import { AlmacenamientoArchivos } from '../almacenamiento/almacenamiento-archivos.js';
import { validarSubida } from '../almacenamiento/subidas.js';
import type { Tesis } from '../tesis/tesis.entity.js';
import type { TesisService } from '../tesis/tesis.service.js';
import type { User } from '../usuarios/usuario.entity.js';
import {
  ESTADOS_SUBIDA_DOCUMENTO,
  OBSERVACIONES_ABIERTAS as ABIERTAS,
  type EstadoDocumento,
  type TipoDocumento,
} from './constantes.js';
import type {
  ActualizarObservacionAvanceDto,
  CrearObservacionAvanceDto,
  DictamenJuradoDto,
  DictamenTutorDto,
} from './dto/documento.dto.js';
import type { DocumentosRepository } from './documentos.repository.js';
import { porVersion, vistaAvance, vistaDocumento, vistaObservacion } from './documentos.mapper.js';

export interface ArchivoDescarga {
  contenido: Readable;
  tipoMime: string;
  nombre: string;
  disposicion: 'inline' | 'attachment';
}

/** Estados de tesis en los que todavía no existe ningún documento de etapa. */
const SIN_DOCUMENTO = ['propuesta', 'observada'];

/** Documentos de etapa, avances, observaciones ancladas y dictámenes. */
export class DocumentosService {
  constructor(
    private readonly repo: DocumentosRepository,
    private readonly almacenamiento: AlmacenamientoArchivos,
    private readonly tesis: TesisService,
  ) {}

  // ── Lectura ──────────────────────────────────────────────────

  /** Perfil y proyecto de una tesis con su estado, versiones y dictámenes. */
  async obtenerDocumentos(usuario: User, idTesis: string) {
    const tesis = await this.tesis.acceder(usuario, idTesis);
    await this.asegurarDocumentos(tesis);
    const docs = await this.repo.listarDeTesis(idTesis);
    const perfil = docs.find((d) => d.tipo === 'perfil') ?? null;
    const proyecto = docs.find((d) => d.tipo === 'proyecto') ?? null;
    const fase = proyecto ? 'proyecto' : perfil ? 'perfil' : 'tema';
    return {
      thesisId: idTesis,
      fase,
      perfil: perfil ? vistaDocumento(perfil, tesis.jurado.length) : null,
      proyecto: proyecto ? vistaDocumento(proyecto, tesis.jurado.length) : null,
    };
  }

  /** Historial de versiones de una etapa, de la más antigua a la más reciente. */
  async listarAvances(usuario: User, idTesis: string, tipo: TipoDocumento) {
    const tesis = await this.tesis.acceder(usuario, idTesis);
    await this.asegurarDocumentos(tesis);
    const documento = await this.documentoDe(idTesis, tipo);
    if (!documento) throw new NotFoundError(`La etapa ${tipo} todavía no está habilitada`);
    return (await this.repo.listarAvances(documento.id)).map(vistaAvance);
  }

  private async documentoDe(idTesis: string, tipo: TipoDocumento) {
    return this.repo.buscarPorTipo(idTesis, tipo);
  }

  private async cargarDocumento(idDocumento: string) {
    const documento = await this.repo.buscarCompleto(idDocumento);
    if (!documento) throw new NotFoundError('Documento no encontrado');
    return documento;
  }

  // ── Subida de avances ────────────────────────────────────────

  /** Sube una versión nueva (libre o contra una entrega programada). */
  async subirAvance(
    usuario: User,
    idTesis: string,
    tipo: TipoDocumento,
    archivo: Express.Multer.File | undefined,
    comentario?: string,
    idTarea?: string,
  ) {
    const tesis = await this.tesis.acceder(usuario, idTesis);
    if (tesis.estudianteId !== usuario.id) {
      throw new ForbiddenError('Solo el estudiante de la tesis puede subir avances');
    }
    await this.asegurarDocumentos(tesis);
    const documento = await this.documentoDe(idTesis, tipo);
    if (!documento) throw new ConflictError(`La etapa ${tipo} todavía no está habilitada`);
    this.asegurarSubible(documento.estado, tipo);

    if (idTarea && !(await this.repo.tareaPerteneceATesis(idTarea, idTesis))) {
      throw new BadRequestError('La entrega indicada no pertenece a esta tesis');
    }

    const { nombreOriginal, extension, mime } = validarSubida(archivo, ['pdf', 'docx']);
    const clave = `documents/${documento.id}/${uuidv7()}.${extension}`;
    await this.almacenamiento.guardar(clave, archivo!.buffer);

    let guardado: Awaited<ReturnType<DocumentosRepository['crearAvance']>>;
    try {
      guardado = await this.repo.transaccion(async (tx) => {
        const bloqueado = await tx.bloquear(documento.id);
        if (!bloqueado) throw new NotFoundError('Documento no encontrado');
        this.asegurarSubible(bloqueado.estado, tipo);

        const ultima = await tx.ultimaVersion(documento.id);
        const avance = await tx.crearAvance({
          documentId: documento.id,
          version: ultima + 1,
          originalName: nombreOriginal,
          storageKey: clave,
          mimeType: mime,
          sizeBytes: archivo!.size,
          comment: comentario?.trim() ?? '',
          origen: idTarea ? 'programada' : 'libre',
          taskId: idTarea ?? null,
          uploadedBy: usuario.id,
        });
        bloqueado.currentVersion = avance.version;
        // Una corrección reabre el trabajo: el tutor vuelve a recibir la versión.
        if (bloqueado.estado === 'observado_tutor' || bloqueado.estado === 'rechazado_jurado') {
          bloqueado.estado = 'en_desarrollo';
        }
        await tx.guardar(bloqueado);
        return avance;
      });
    } catch (error) {
      await this.almacenamiento.eliminar(clave);
      throw error;
    }

    return this.vistaAvancePorId(guardado.id);
  }

  private asegurarSubible(estado: EstadoDocumento, tipo: TipoDocumento) {
    if (ESTADOS_SUBIDA_DOCUMENTO.includes(estado)) return;
    if (estado === 'aprobado_tutor' || estado === 'en_revision_jurado') {
      throw new ConflictError(
        `El ${tipo} ya fue aprobado por el tutor: espera el dictamen del jurado antes de subir otra versión`,
      );
    }
    throw new ConflictError('El documento está en revisión: espera el dictamen antes de subir otra versión');
  }

  private async vistaAvancePorId(id: string) {
    const avance = await this.repo.buscarAvance(id);
    if (!avance) throw new NotFoundError('Avance no encontrado');
    return vistaAvance(avance);
  }

  // ── Descarga / visor ─────────────────────────────────────────

  /** Archivo original del avance. `inline` solo para PDF (el navegador puede mostrarlo). */
  async descargarAvance(usuario: User, idAvance: string, inline = false): Promise<ArchivoDescarga> {
    const avance = await this.repo.buscarAvanceConTesisCompleta(idAvance);
    if (!avance) throw new NotFoundError('Avance no encontrado');
    await this.tesis.acceder(usuario, avance.document.thesisId);

    let contenido: Readable;
    try {
      contenido = await this.almacenamiento.abrir(avance.storageKey);
    } catch {
      throw new NotFoundError('El archivo ya no está disponible');
    }
    const nombre = encodeURIComponent(avance.originalName).replace(
      /['()*]/g,
      (c) => `%${c.charCodeAt(0).toString(16)}`,
    );
    const esPdf = avance.mimeType === 'application/pdf';
    return {
      contenido,
      tipoMime: avance.mimeType,
      nombre,
      disposicion: inline && esPdf ? 'inline' : 'attachment',
    };
  }

  // ── Observaciones ────────────────────────────────────────────

  private async cargarAvanceConTesis(idAvance: string) {
    const avance = await this.repo.buscarAvanceConTesis(idAvance);
    if (!avance) throw new NotFoundError('Avance no encontrado');
    return avance;
  }

  private esTutor(tesis: Tesis, idUsuario: string) {
    return tesis.tutores.some((vinculo) => vinculo.tutorId === idUsuario);
  }

  private esAsesor(tesis: Tesis, idUsuario: string) {
    return tesis.tutores.some((vinculo) => vinculo.tutorId === idUsuario && vinculo.rol === 'asesor');
  }

  private esJurado(tesis: Tesis, idUsuario: string) {
    return tesis.jurado.some((vinculo) => vinculo.juradoId === idUsuario);
  }

  private puedeObservar(usuario: User, tesis: Tesis) {
    return (
      usuario.role === 'administrador' ||
      this.esTutor(tesis, usuario.id) ||
      this.esJurado(tesis, usuario.id)
    );
  }

  async crearObservacion(usuario: User, idAvance: string, dto: CrearObservacionAvanceDto) {
    const avance = await this.cargarAvanceConTesis(idAvance);
    const tesis = avance.document.thesis;
    if (!this.puedeObservar(usuario, tesis)) {
      throw new ForbiddenError('Solo el tutor o el jurado pueden observar este documento');
    }

    const anclada = dto.page !== undefined || dto.quote !== undefined || dto.x !== undefined;
    const creada = await this.repo.crearObservacion({
        advanceId: avance.id,
        documentId: avance.documentId,
        authorId: usuario.id,
        detail: dto.detail.trim(),
        kind: anclada ? 'anclada' : 'general',
        page: dto.page ?? null,
        anchor: anclada
          ? {
              page: dto.page,
              quote: dto.quote?.trim() || undefined,
              x: dto.x,
              y: dto.y,
              width: dto.width,
              height: dto.height,
            }
          : null,
        blocking: dto.blocking ?? true,
        status: 'abierta',
    });
    return vistaObservacion(creada);
  }

  async listarObservaciones(usuario: User, idAvance: string) {
    const avance = await this.cargarAvanceConTesis(idAvance);
    await this.tesis.acceder(usuario, avance.document.thesisId);
    return (await this.repo.listarObservaciones(idAvance)).map(vistaObservacion);
  }

  /** Responder/atender (estudiante) o resolver/descartar (tutor, jurado o administrador). */
  async actualizarObservacion(usuario: User, id: string, dto: ActualizarObservacionAvanceDto) {
    const observacion = await this.repo.buscarObservacionConTesis(id);
    if (!observacion) throw new NotFoundError('Observación no encontrada');

    const tesis = observacion.advance.document.thesis;
    const estudiante = tesis.estudianteId === usuario.id;
    const revisor = this.puedeObservar(usuario, tesis);

    if (dto.accion === 'responder' || dto.accion === 'atender') {
      if (!estudiante) throw new ForbiddenError('Solo el estudiante de la tesis puede responder esta observación');
      if (dto.accion === 'responder') {
        const texto = dto.comment?.trim();
        if (!texto) throw new BadRequestError('Escribe la respuesta a la observación');
        observacion.reply = texto;
        observacion.repliedAt = new Date();
        if (observacion.status === 'abierta') observacion.status = 'atendida';
      } else {
        observacion.status = 'atendida';
      }
    } else {
      if (!revisor) throw new ForbiddenError('Solo el tutor o el jurado pueden cerrar esta observación');
      observacion.status = dto.accion === 'resolver' ? 'resuelta' : 'descartada';
      observacion.resolvedBy = usuario.id;
      observacion.resolvedAt = new Date();
      if (dto.comment?.trim()) observacion.reply = dto.comment.trim();
    }

    return vistaObservacion(await this.repo.guardarObservacion(observacion));
  }

  // ── Flujo de aprobación ──────────────────────────────────────

  /** El estudiante solicita la revisión del tutor sobre la última versión. */
  async solicitarRevision(usuario: User, idTesis: string, tipo: TipoDocumento) {
    const tesis = await this.tesis.acceder(usuario, idTesis);
    if (tesis.estudianteId !== usuario.id) {
      throw new ForbiddenError('Solo el estudiante de la tesis puede solicitar la revisión');
    }
    await this.asegurarDocumentos(tesis);
    const documento = await this.documentoDe(idTesis, tipo);
    if (!documento) throw new ConflictError(`La etapa ${tipo} todavía no está habilitada`);
    if (!['en_desarrollo', 'observado_tutor', 'rechazado_jurado'].includes(documento.estado)) {
      throw new ConflictError('El documento ya está en revisión o aprobado');
    }

    const cargado = await this.cargarDocumento(documento.id);
    const ultimo = [...cargado.avances].sort(porVersion).at(-1);
    if (!ultimo) throw new ConflictError('Sube al menos un avance antes de solicitar la revisión');
    const bloqueantes = (ultimo.observations ?? []).filter((o) => o.blocking && ABIERTAS.includes(o.status));
    if (bloqueantes.length) {
      throw new ConflictError('Atiende las observaciones pendientes antes de enviar el documento');
    }

    documento.estado = 'en_revision_tutor';
    await this.repo.guardar(documento);
    await this.cambiarEstadoTesis(idTesis, 'en_revision');
    return this.obtenerDocumentos(usuario, idTesis);
  }

  /** El tutor aprueba u observa la etapa. */
  async dictaminarTutor(usuario: User, idTesis: string, tipo: TipoDocumento, dto: DictamenTutorDto) {
    const tesis = await this.tesis.acceder(usuario, idTesis);
    if (usuario.role !== 'administrador' && !this.esAsesor(tesis, usuario.id)) {
      throw new ForbiddenError('Solo el asesor principal puede dictaminar la etapa');
    }

    const documento = await this.documentoDe(idTesis, tipo);
    if (!documento) throw new ConflictError(`La etapa ${tipo} todavía no está habilitada`);

    const cargado = await this.cargarDocumento(documento.id);
    const ultimo = [...cargado.avances].sort(porVersion).at(-1);
    if (!ultimo) throw new ConflictError('El documento no tiene avances que dictaminar');
    if (documento.estado !== 'en_revision_tutor') {
      throw new ConflictError('El documento no está en revisión del tutor');
    }
    if (dto.decision === 'observado' && !dto.comment?.trim()) {
      throw new BadRequestError('Indica qué debe corregir el estudiante');
    }

    const pendientes = (ultimo.observations ?? []).filter((o) => o.blocking && ABIERTAS.includes(o.status));
    if (dto.decision === 'aprobado' && pendientes.length) {
      throw new ConflictError('Resuelve las observaciones pendientes antes de aprobar');
    }

    await this.repo.transaccion(async (tx) => {
      const bloqueado = await tx.bloquear(documento.id);
      if (!bloqueado) throw new NotFoundError('Documento no encontrado');
      if (bloqueado.estado !== 'en_revision_tutor') {
        throw new ConflictError('El documento no está en revisión del tutor');
      }

      await tx.agregarDictamen({
        documentId: documento.id,
        advanceId: ultimo.id,
        stage: 'tutor',
        decision: dto.decision,
        comment: dto.comment?.trim() ?? '',
        actorId: usuario.id,
      });
      if (dto.decision === 'observado') {
        await tx.agregarObservacion({
          advanceId: ultimo.id,
          documentId: documento.id,
          authorId: usuario.id,
          detail: dto.comment!.trim(),
          kind: 'general',
          blocking: true,
          status: 'abierta',
        });
        bloqueado.estado = 'observado_tutor';
      } else {
        bloqueado.estado = 'aprobado_tutor';
        bloqueado.approvedAdvanceId = ultimo.id;
      }
      await tx.guardar(bloqueado);
    });

    await this.cambiarEstadoTesis(idTesis, dto.decision === 'aprobado' ? 'en_revision' : 'en_desarrollo');
    return this.obtenerDocumentos(usuario, idTesis);
  }

  /** El administrador fija la versión aprobada y la envía al jurado. */
  async enviarAlJurado(usuario: User, idTesis: string, tipo: TipoDocumento) {
    if (usuario.role !== 'administrador') {
      throw new ForbiddenError('Solo coordinación puede enviar el documento al jurado');
    }
    const tesis = await this.tesis.acceder(usuario, idTesis);
    if (tesis.jurado.length < 3) {
      throw new ConflictError('Designa el jurado completo antes de enviar el documento');
    }
    const documento = await this.documentoDe(idTesis, tipo);
    if (!documento) throw new ConflictError(`La etapa ${tipo} todavía no está habilitada`);
    if (documento.estado === 'en_revision_jurado') {
      throw new ConflictError('El documento ya está en revisión del jurado');
    }
    if (documento.estado !== 'aprobado_tutor' || !documento.approvedAdvanceId) {
      throw new ConflictError('El tutor debe aprobar el documento antes de enviarlo al jurado');
    }

    documento.estado = 'en_revision_jurado';
    await this.repo.guardar(documento);
    await this.cambiarEstadoTesis(idTesis, 'jurado');
    return this.obtenerDocumentos(usuario, idTesis);
  }

  /** Voto individual del jurado sobre la versión enviada. */
  async dictaminarJurado(usuario: User, idTesis: string, tipo: TipoDocumento, dto: DictamenJuradoDto) {
    const tesis = await this.tesis.acceder(usuario, idTesis);
    if (usuario.role !== 'jurado' && usuario.role !== 'docente' && usuario.role !== 'administrador') {
      throw new ForbiddenError('Solo el jurado puede dictaminar este documento');
    }
    if (usuario.role !== 'administrador' && !this.esJurado(tesis, usuario.id)) {
      throw new ForbiddenError('No eres miembro del jurado de esta tesis');
    }
    if (dto.decision === 'rechazado' && (dto.comment?.trim().length ?? 0) < 3) {
      throw new BadRequestError('Indica qué debe corregirse para rechazar la etapa');
    }

    const documento = await this.documentoDe(idTesis, tipo);
    if (!documento) throw new ConflictError(`La etapa ${tipo} todavía no está habilitada`);
    if (documento.estado !== 'en_revision_jurado' || !documento.approvedAdvanceId) {
      throw new ConflictError('El documento no está listo para el dictamen del jurado');
    }

    let resultado: 'pendiente' | 'aprobado' | 'rechazado' = 'pendiente';
    try {
      resultado = await this.repo.transaccion(async (tx) => {
        const bloqueado = await tx.bloquear(documento.id);
        if (!bloqueado) throw new NotFoundError('Documento no encontrado');
        if (bloqueado.estado !== 'en_revision_jurado' || !bloqueado.approvedAdvanceId) {
          throw new ConflictError('El documento no está listo para el dictamen del jurado');
        }

        const yaVoto = await tx.haVotadoJurado(bloqueado.approvedAdvanceId, usuario.id);
        if (yaVoto) throw new ConflictError('Ya emitiste tu dictamen para esta versión');

        await tx.agregarDictamen({
          documentId: bloqueado.id,
          advanceId: bloqueado.approvedAdvanceId,
          stage: 'jurado',
          decision: dto.decision,
          comment: dto.comment?.trim() ?? '',
          actorId: usuario.id,
        });

        const votos = await tx.votosJurado(bloqueado.approvedAdvanceId);

        const aprobaciones = votos.filter((v) => v.decision === 'aprobado').length;
        const rechazos = votos.filter((v) => v.decision === 'rechazado').length;
        const aprobado = aprobaciones > tesis.jurado.length / 2;

        if (aprobado) {
          bloqueado.estado = 'aprobado_jurado';
          if (bloqueado.tipo === 'perfil') {
            await tx.abrirDocumento(tesis.id, 'proyecto');
            await tx.cambiarEstadoTesis(tesis.id, 'en_desarrollo');
          } else {
            await tx.cambiarEstadoTesis(tesis.id, 'sustentacion');
          }
        } else if (rechazos > tesis.jurado.length / 2) {
          bloqueado.estado = 'rechazado_jurado';
          await tx.cambiarEstadoTesis(tesis.id, 'en_desarrollo');
        }
        await tx.guardar(bloqueado);
        return bloqueado.estado === 'aprobado_jurado'
          ? 'aprobado'
          : bloqueado.estado === 'rechazado_jurado'
            ? 'rechazado'
            : 'pendiente';
      });
    } catch (error) {
      if ((error as { code?: string }).code === '23505') {
        throw new ConflictError('Ya emitiste tu dictamen para esta versión');
      }
      throw error;
    }

    return { resultado, documentos: await this.obtenerDocumentos(usuario, idTesis) };
  }

  /** Resultado consolidado del jurado para la versión enviada. */
  async resultadoJurado(usuario: User, idTesis: string, tipo: TipoDocumento) {
    const tesis = await this.tesis.acceder(usuario, idTesis);
    const documento = await this.documentoDe(idTesis, tipo);
    if (!documento) throw new NotFoundError(`La etapa ${tipo} todavía no está habilitada`);
    const cargado = await this.cargarDocumento(documento.id);
    return vistaDocumento(cargado, tesis.jurado.length);
  }

  // ── Creación perezosa de documentos ──────────────────────────

  /** Crea el perfil al aprobar el tema y el proyecto al aprobar el perfil. */
  private async asegurarDocumentos(tesis: Tesis) {
    if (SIN_DOCUMENTO.includes(tesis.estado)) return;
    await this.abrirDocumento(tesis.id, 'perfil');
    const perfil = await this.documentoDe(tesis.id, 'perfil');
    if (perfil?.estado === 'aprobado_jurado') await this.abrirDocumento(tesis.id, 'proyecto');
  }

  private abrirDocumento(idTesis: string, tipo: TipoDocumento) {
    return this.repo.abrirDocumento(idTesis, tipo);
  }

  private cambiarEstadoTesis(idTesis: string, estado: Tesis['estado']) {
    return this.repo.cambiarEstadoTesis(idTesis, estado);
  }
}
