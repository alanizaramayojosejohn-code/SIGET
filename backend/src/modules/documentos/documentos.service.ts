import type { Readable } from 'node:stream';
import { v7 as uuidv7 } from 'uuid';
import { ErrorSolicitudInvalida, ErrorConflicto, ErrorProhibido, ErrorNoEncontrado } from '../../core/http/errores.js';
import { AlmacenamientoArchivos } from '../almacenamiento/almacenamiento-archivos.js';
import { validarSubida } from '../almacenamiento/subidas.js';
import type { Tesis } from '../tesis/tesis.entity.js';
import type { DocumentoTesis } from './documento.entity.js';
import type { TesisService } from '../tesis/tesis.service.js';
import type { Usuario } from '../usuarios/usuario.entity.js';
import { ENTREGABLE } from '../asignaciones/constantes.js';
import { tieneObservaciones, validarChecklist, type ItemChecklist } from './checklist-perfil.js';
import {
  ESTADOS_ENVIABLE_DOCUMENTO,
  OBSERVACIONES_ABIERTAS as ABIERTAS,
  type EstadoDocumento,
  type TipoDocumento,
} from './constantes.js';
import type {
  ActualizarObservacionAvanceDto,
  CrearObservacionAvanceDto,
  DictamenJuradoDto,
  RevisarAvanceDto,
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
  async obtenerDocumentos(usuario: Usuario, idTesis: string) {
    const tesis = await this.tesis.acceder(usuario, idTesis);
    await this.asegurarDocumentos(tesis);
    const docs = await this.repo.listarDeTesis(idTesis);
    const perfil = docs.find((d) => d.tipo === 'perfil') ?? null;
    const proyecto = docs.find((d) => d.tipo === 'proyecto') ?? null;
    const fase = proyecto ? 'proyecto' : perfil ? 'perfil' : 'tema';
    const juradoIds = this.idsJurado(tesis);
    const conAsesor = this.tieneAsesor(tesis);
    return {
      tesisId: idTesis,
      fase,
      perfil: perfil ? vistaDocumento(perfil, juradoIds, conAsesor) : null,
      proyecto: proyecto ? vistaDocumento(proyecto, juradoIds, conAsesor) : null,
    };
  }

  private idsJurado(tesis: Tesis) {
    return tesis.jurado.map((vinculo) => vinculo.juradoId);
  }

  /** ¿La tesis tiene asesor principal? Sin él, el estudiante envía directo (sin paso de tutor). */
  private tieneAsesor(tesis: Tesis) {
    return tesis.tutores.some((vinculo) => vinculo.rol === 'asesor');
  }

  /** Historial de versiones de una etapa, de la más antigua a la más reciente. */
  async listarAvances(usuario: Usuario, idTesis: string, tipo: TipoDocumento) {
    const tesis = await this.tesis.acceder(usuario, idTesis);
    await this.asegurarDocumentos(tesis);
    const documento = await this.documentoDe(idTesis, tipo);
    if (!documento) throw new ErrorNoEncontrado(`La etapa ${tipo} todavía no está habilitada`);
    return (await this.repo.listarAvances(documento.id)).map(vistaAvance);
  }

  private async documentoDe(idTesis: string, tipo: TipoDocumento) {
    return this.repo.buscarPorTipo(idTesis, tipo);
  }

  private async cargarDocumento(idDocumento: string) {
    const documento = await this.repo.buscarCompleto(idDocumento);
    if (!documento) throw new ErrorNoEncontrado('Documento no encontrado');
    return documento;
  }

  // ── Subida de avances ────────────────────────────────────────

  /** Sube una versión nueva (libre o contra una entrega programada). */
  async subirAvance(
    usuario: Usuario,
    idTesis: string,
    tipo: TipoDocumento,
    archivo: Express.Multer.File | undefined,
    comentario?: string,
    idTarea?: string,
  ) {
    const tesis = await this.tesis.acceder(usuario, idTesis);
    if (tesis.estudianteId !== usuario.id) {
      throw new ErrorProhibido('Solo el estudiante de la tesis puede subir avances');
    }
    await this.asegurarDocumentos(tesis);
    const documento = await this.documentoDe(idTesis, tipo);
    if (!documento) throw new ErrorConflicto(`La etapa ${tipo} todavía no está habilitada`);
    this.asegurarSubible(documento.estado, tipo);

    if (idTarea) {
      if (!(await this.repo.tareaPerteneceATesis(idTarea, idTesis))) {
        throw new ErrorSolicitudInvalida('La entrega indicada no pertenece a esta tesis');
      }
      const tarea = await this.repo.buscarTarea(idTarea);
      if (tarea && !ENTREGABLE.includes(tarea.estado)) {
        throw new ErrorConflicto(
          tarea.estado === 'aprobado' ? 'Esta entrega ya fue aprobada' : 'Tu avance anterior aún está en revisión',
        );
      }
    }

    const { nombreOriginal, extension, mime } = validarSubida(archivo, ['pdf', 'docx']);
    const clave = `documents/${documento.id}/${uuidv7()}.${extension}`;
    await this.almacenamiento.guardar(clave, archivo!.buffer);

    let guardado: Awaited<ReturnType<DocumentosRepository['crearAvance']>>;
    try {
      guardado = await this.repo.transaccion(async (tx) => {
        const bloqueado = await tx.bloquear(documento.id);
        if (!bloqueado) throw new ErrorNoEncontrado('Documento no encontrado');
        this.asegurarSubible(bloqueado.estado, tipo);

        const ultima = await tx.ultimaVersion(documento.id);
        const avance = await tx.crearAvance({
          documentoId: documento.id,
          version: ultima + 1,
          nombreOriginal,
          claveAlmacenamiento: clave,
          tipoMime: mime,
          tamanoBytes: archivo!.size,
          comentario: comentario?.trim() ?? '',
          origen: idTarea ? 'programada' : 'libre',
          tareaId: idTarea ?? null,
          subidoPor: usuario.id,
        });
        bloqueado.versionActual = avance.version;
        await tx.guardar(bloqueado);

        if (idTarea) {
          const tarea = await tx.bloquearTarea(idTarea);
          if (tarea) {
            if (!ENTREGABLE.includes(tarea.estado)) throw new ErrorConflicto('Tu avance anterior aún está en revisión');
            tarea.estado = 'entregado';
            await tx.guardarTarea(tarea);
          }
        }
        return avance;
      });
    } catch (error) {
      await this.almacenamiento.eliminar(clave);
      throw error;
    }

    return this.vistaAvancePorId(guardado.id);
  }

  /** Los borradores se pueden subir en cualquier momento, salvo cuando la etapa ya quedó aprobada. */
  private asegurarSubible(estado: EstadoDocumento, tipo: TipoDocumento) {
    if (estado === 'aprobado_jurado') throw new ErrorConflicto(`El ${tipo} ya fue aprobado por los tribunales`);
  }

  private async vistaAvancePorId(id: string) {
    const avance = await this.repo.buscarAvance(id);
    if (!avance) throw new ErrorNoEncontrado('Avance no encontrado');
    return vistaAvance(avance);
  }

  // ── Descarga / visor ─────────────────────────────────────────

  /** Archivo original del avance. `inline` solo para PDF (el navegador puede mostrarlo). */
  async descargarAvance(usuario: Usuario, idAvance: string, inline = false): Promise<ArchivoDescarga> {
    const avance = await this.repo.buscarAvanceConTesisCompleta(idAvance);
    if (!avance) throw new ErrorNoEncontrado('Avance no encontrado');
    await this.tesis.acceder(usuario, avance.documento.tesisId);

    let contenido: Readable;
    try {
      contenido = await this.almacenamiento.abrir(avance.claveAlmacenamiento);
    } catch {
      throw new ErrorNoEncontrado('El archivo ya no está disponible');
    }
    const nombre = encodeURIComponent(avance.nombreOriginal).replace(
      /['()*]/g,
      (c) => `%${c.charCodeAt(0).toString(16)}`,
    );
    const esPdf = avance.tipoMime === 'application/pdf';
    return {
      contenido,
      tipoMime: avance.tipoMime,
      nombre,
      disposicion: inline && esPdf ? 'inline' : 'attachment',
    };
  }

  // ── Observaciones ────────────────────────────────────────────

  private async cargarAvanceConTesis(idAvance: string) {
    const avance = await this.repo.buscarAvanceConTesis(idAvance);
    if (!avance) throw new ErrorNoEncontrado('Avance no encontrado');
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

  private puedeObservar(usuario: Usuario, tesis: Tesis) {
    return (
      usuario.rol === 'administrador' ||
      this.esTutor(tesis, usuario.id) ||
      this.esJurado(tesis, usuario.id)
    );
  }

  async crearObservacion(usuario: Usuario, idAvance: string, dto: CrearObservacionAvanceDto) {
    const avance = await this.cargarAvanceConTesis(idAvance);
    const tesis = avance.documento.tesis;
    if (!this.puedeObservar(usuario, tesis)) {
      throw new ErrorProhibido('Solo el tutor o el jurado pueden observar este documento');
    }

    const anclada = dto.pagina !== undefined || dto.cita !== undefined || dto.x !== undefined;
    const creada = await this.repo.crearObservacion({
        avanceId: avance.id,
        documentoId: avance.documentoId,
        autorId: usuario.id,
        detalle: dto.detalle.trim(),
        tipo: anclada ? 'anclada' : 'general',
        pagina: dto.pagina ?? null,
        anclaje: anclada
          ? {
              pagina: dto.pagina,
              cita: dto.cita?.trim() || undefined,
              x: dto.x,
              y: dto.y,
              ancho: dto.ancho,
              alto: dto.alto,
            }
          : null,
        bloqueante: dto.bloqueante ?? true,
        estado: 'abierta',
    });
    return vistaObservacion(creada);
  }

  async listarObservaciones(usuario: Usuario, idAvance: string) {
    const avance = await this.cargarAvanceConTesis(idAvance);
    await this.tesis.acceder(usuario, avance.documento.tesisId);
    return (await this.repo.listarObservaciones(idAvance)).map(vistaObservacion);
  }

  /** Responder/atender (estudiante) o resolver/descartar (tutor, jurado o administrador). */
  async actualizarObservacion(usuario: Usuario, id: string, dto: ActualizarObservacionAvanceDto) {
    const observacion = await this.repo.buscarObservacionConTesis(id);
    if (!observacion) throw new ErrorNoEncontrado('Observación no encontrada');

    const tesis = observacion.avance.documento.tesis;
    const estudiante = tesis.estudianteId === usuario.id;
    const revisor = this.puedeObservar(usuario, tesis);

    if (dto.accion === 'responder' || dto.accion === 'atender') {
      if (!estudiante) throw new ErrorProhibido('Solo el estudiante de la tesis puede responder esta observación');
      if (dto.accion === 'responder') {
        const texto = dto.comentario?.trim();
        if (!texto) throw new ErrorSolicitudInvalida('Escribe la respuesta a la observación');
        observacion.respuesta = texto;
        observacion.respondidaEn = new Date();
        if (observacion.estado === 'abierta') observacion.estado = 'atendida';
      } else {
        observacion.estado = 'atendida';
      }
    } else {
      if (!revisor) throw new ErrorProhibido('Solo el tutor o el jurado pueden cerrar esta observación');
      observacion.estado = dto.accion === 'resolver' ? 'resuelta' : 'descartada';
      observacion.resueltaPor = usuario.id;
      observacion.resueltaEn = new Date();
      if (dto.comentario?.trim()) observacion.respuesta = dto.comentario.trim();
    }

    return vistaObservacion(await this.repo.guardarObservacion(observacion));
  }

  // ── Envío formal a los tribunales ────────────────────────────

  /**
   * El estudiante envía formalmente una versión (perfil o proyecto). Se envía un avance que ya
   * existe —no se sube un archivo nuevo—, así lo que llega a los tribunales es exactamente lo
   * que se revisó. Con asesor el avance debe estar aprobado por él; sin asesor se envía directo.
   */
  async enviarEtapa(usuario: Usuario, idTesis: string, tipo: TipoDocumento, idAvance: string) {
    const tesis = await this.tesis.acceder(usuario, idTesis);
    if (tesis.estudianteId !== usuario.id) {
      throw new ErrorProhibido('Solo el estudiante del proyecto puede enviar la etapa');
    }
    await this.asegurarDocumentos(tesis);
    const documento = await this.documentoDe(idTesis, tipo);
    if (!documento) throw new ErrorConflicto(`La etapa ${tipo} todavía no está habilitada`);
    this.asegurarEnviable(documento.estado, tipo);

    const avance = await this.repo.buscarAvance(idAvance);
    if (!avance || avance.documentoId !== documento.id) {
      throw new ErrorSolicitudInvalida(`Ese avance no pertenece a tu ${tipo}`);
    }
    if (await this.repo.avanceYaEnviado(avance.id)) {
      throw new ErrorConflicto('Esta versión ya se envió: sube un avance nuevo con las correcciones');
    }
    if (this.tieneAsesor(tesis)) {
      if (avance.estadoRevision !== 'revisado') {
        throw new ErrorConflicto('Tu asesor debe aprobar esta versión antes de que puedas enviarla');
      }
      if ((avance.observaciones ?? []).some((o) => o.bloqueante && ABIERTAS.includes(o.estado))) {
        throw new ErrorConflicto('Atiende las observaciones pendientes antes de enviar esta versión');
      }
    }

    const conTribunal = tesis.jurado.length >= 3;
    try {
      await this.repo.transaccion(async (tx) => {
        const bloqueado = await tx.bloquear(documento.id);
        if (!bloqueado) throw new ErrorNoEncontrado('Documento no encontrado');
        this.asegurarEnviable(bloqueado.estado, tipo);

        const version = (await tx.ultimaVersionEnvio(documento.id)) + 1;
        await tx.crearEnvio({
          documentoId: documento.id,
          version,
          avanceId: avance.id,
          estado: conTribunal ? 'en_revision_jurado' : 'en_designacion',
          enviadoPor: usuario.id,
        });
        bloqueado.estado = conTribunal ? 'en_revision_jurado' : 'en_designacion';
        bloqueado.avanceAprobadoId = avance.id;
        await tx.guardar(bloqueado);
        await tx.cambiarEstadoTesis(idTesis, conTribunal ? 'jurado' : 'en_revision');
      });
    } catch (error) {
      if ((error as { code?: string }).code === '23505') {
        throw new ErrorConflicto('Esta versión ya se envió');
      }
      throw error;
    }
    return this.obtenerDocumentos(usuario, idTesis);
  }

  private asegurarEnviable(estado: EstadoDocumento, tipo: TipoDocumento) {
    if (ESTADOS_ENVIABLE_DOCUMENTO.includes(estado)) return;
    if (estado === 'aprobado_jurado') throw new ErrorConflicto(`El ${tipo} ya fue aprobado por los tribunales`);
    throw new ErrorConflicto(`Tu ${tipo} ya está con coordinación o con los tribunales: espera su decisión`);
  }

  /** El administrador envía el documento a los tribunales ya designados. */
  async enviarAlJurado(usuario: Usuario, idTesis: string, tipo: TipoDocumento) {
    if (usuario.rol !== 'administrador') {
      throw new ErrorProhibido('Solo coordinación puede enviar el documento a los tribunales');
    }
    const tesis = await this.tesis.acceder(usuario, idTesis);
    if (tesis.jurado.length < 3) {
      throw new ErrorConflicto('Designa los tres tribunales antes de enviar el documento');
    }
    const documento = await this.documentoDe(idTesis, tipo);
    if (!documento) throw new ErrorConflicto(`La etapa ${tipo} todavía no está habilitada`);
    if (documento.estado === 'en_revision_jurado') {
      throw new ErrorConflicto('El documento ya está en revisión de los tribunales');
    }
    if (documento.estado !== 'en_designacion') {
      throw new ErrorConflicto('El estudiante todavía no envió el documento');
    }

    await this.repo.transaccion(async (tx) => {
      const bloqueado = await tx.bloquear(documento.id);
      if (!bloqueado || bloqueado.estado !== 'en_designacion') {
        throw new ErrorConflicto('El documento ya no espera la designación del tribunal');
      }
      const envio = await tx.ultimoEnvio(documento.id);
      if (!envio) throw new ErrorConflicto('El estudiante todavía no envió el documento');
      envio.estado = 'en_revision_jurado';
      await tx.guardarEnvio(envio);
      bloqueado.estado = 'en_revision_jurado';
      await tx.guardar(bloqueado);
      await tx.cambiarEstadoTesis(idTesis, 'jurado');
    });
    return this.obtenerDocumentos(usuario, idTesis);
  }

  /** Voto individual de un tribunal sobre el envío vigente. */
  async dictaminarJurado(usuario: Usuario, idTesis: string, tipo: TipoDocumento, dto: DictamenJuradoDto) {
    const tesis = await this.tesis.acceder(usuario, idTesis);
    if (!this.esJurado(tesis, usuario.id)) {
      throw new ErrorProhibido('Solo los miembros del tribunal pueden votar este documento');
    }
    const comentario = dto.comentario?.trim() ?? '';

    // El perfil se vota con el formulario de evaluación; el proyecto, con decisión y comentario.
    let checklist: ItemChecklist[] | null = null;
    if (tipo === 'perfil') {
      if (!dto.checklist?.length) throw new ErrorSolicitudInvalida('Completa el formulario de evaluación del perfil');
      const validado = validarChecklist(
        dto.checklist.map((i) => ({ item: i.item, valor: i.valor, sugerencia: i.sugerencia ?? '' })),
      );
      if ('error' in validado) throw new ErrorSolicitudInvalida(validado.error);
      checklist = validado.items;
      // Aprobar el tema es válido aunque queden sugerencias: el estudiante decide cuándo corregirlas.
      // Rechazarlo exige decir por qué: algún componente por corregir o un comentario.
      if (dto.decision === 'observado' && !tieneObservaciones(checklist) && comentario.length < 3) {
        throw new ErrorSolicitudInvalida('Para rechazar el tema indica qué debe corregirse');
      }
    } else if (dto.decision === 'observado' && comentario.length < 3) {
      throw new ErrorSolicitudInvalida('Indica qué debe corregirse para observar la etapa');
    }

    const documento = await this.documentoDe(idTesis, tipo);
    if (!documento) throw new ErrorConflicto(`La etapa ${tipo} todavía no está habilitada`);
    if (documento.estado !== 'en_revision_jurado') {
      throw new ErrorConflicto('El documento no está listo para el voto de los tribunales');
    }

    let resultado: 'pendiente' | 'aprobado' | 'observado' = 'pendiente';
    try {
      resultado = await this.repo.transaccion(async (tx) => {
        const bloqueado = await tx.bloquear(documento.id);
        if (!bloqueado) throw new ErrorNoEncontrado('Documento no encontrado');
        if (bloqueado.estado !== 'en_revision_jurado') {
          throw new ErrorConflicto('El documento no está listo para el voto de los tribunales');
        }
        const envio = await tx.ultimoEnvio(documento.id);
        if (!envio || envio.estado !== 'en_revision_jurado') {
          throw new ErrorConflicto('El documento no está listo para el voto de los tribunales');
        }

        // El tribunal se lee aquí, dentro de la transacción: coordinación puede reemplazar miembros.
        const miembros = (await tx.miembrosJurado(tesis.id)).map((m) => m.juradoId);
        if (!miembros.includes(usuario.id)) {
          throw new ErrorProhibido('Ya no eres miembro del tribunal de esta tesis');
        }
        if (await tx.haVotado(envio.id, usuario.id)) {
          throw new ErrorConflicto('Ya emitiste tu voto para esta versión');
        }

        await tx.agregarVoto({
          envioId: envio.id,
          decision: dto.decision,
          comentario,
          checklist,
          actorId: usuario.id,
        });

        // Solo cuentan los votos de los miembros vigentes. Se decide cuando todos votaron:
        // la aprobación exige unanimidad y un solo voto «observado» devuelve el documento.
        const votos = (await tx.votosDe(envio.id)).filter((v) => miembros.includes(v.actorId));
        if (votos.length < miembros.length) return 'pendiente';

        const aprobado = votos.every((v) => v.decision === 'aprobado');
        envio.estado = aprobado ? 'aprobado' : 'observado';
        await tx.guardarEnvio(envio);
        if (aprobado) {
          bloqueado.estado = 'aprobado_jurado';
          if (bloqueado.tipo === 'perfil') {
            await tx.abrirDocumento(tesis.id, 'proyecto');
            await tx.cambiarEstadoTesis(tesis.id, 'en_desarrollo');
          } else {
            await tx.cambiarEstadoTesis(tesis.id, 'sustentacion');
          }
        } else {
          bloqueado.estado = 'observado_jurado';
          await tx.cambiarEstadoTesis(tesis.id, 'en_desarrollo');
        }
        await tx.guardar(bloqueado);
        return aprobado ? 'aprobado' : 'observado';
      });
    } catch (error) {
      if ((error as { code?: string }).code === '23505') {
        throw new ErrorConflicto('Ya emitiste tu voto para esta versión');
      }
      throw error;
    }

    return { resultado, documentos: await this.obtenerDocumentos(usuario, idTesis) };
  }

  /** Resultado consolidado de los tribunales para el envío vigente. */
  async resultadoJurado(usuario: Usuario, idTesis: string, tipo: TipoDocumento) {
    const tesis = await this.tesis.acceder(usuario, idTesis);
    const documento = await this.documentoDe(idTesis, tipo);
    if (!documento) throw new ErrorNoEncontrado(`La etapa ${tipo} todavía no está habilitada`);
    const cargado = await this.cargarDocumento(documento.id);
    return vistaDocumento(cargado, this.idsJurado(tesis), this.tieneAsesor(tesis));
  }

  /**
   * El tutor cierra su revisión de una versión: «revisado» (sin pendientes) u «observado».
   * Si el avance responde a una entrega programada, esa entrega pasa a aprobada u observada.
   */
  async revisarAvance(usuario: Usuario, idAvance: string, dto: RevisarAvanceDto) {
    const avance = await this.cargarAvanceConTesis(idAvance);
    const tesis = avance.documento.tesis;
    if (usuario.rol !== 'administrador' && !this.esTutor(tesis, usuario.id)) {
      throw new ErrorProhibido('Solo los tutores de la tesis pueden revisar este avance');
    }

    const observaciones = await this.repo.listarObservaciones(avance.id);
    const abiertas = observaciones.filter((o) => ABIERTAS.includes(o.estado));
    if (dto.decision === 'revisado' && abiertas.some((o) => o.bloqueante)) {
      throw new ErrorConflicto('Resuelve las observaciones pendientes antes de dar el avance por revisado');
    }
    if (dto.decision === 'observado' && !abiertas.length && !dto.comentario?.trim()) {
      throw new ErrorSolicitudInvalida('Agrega al menos una observación o un comentario general');
    }

    await this.repo.transaccion(async (tx) => {
      if (dto.decision === 'observado' && dto.comentario?.trim()) {
        await tx.agregarObservacion({
          avanceId: avance.id,
          documentoId: avance.documentoId,
          autorId: usuario.id,
          detalle: dto.comentario.trim(),
          tipo: 'general',
          bloqueante: true,
          estado: 'abierta',
        });
      }
      avance.estadoRevision = dto.decision;
      avance.revisadoPor = usuario.id;
      avance.revisadoEn = new Date();
      await tx.guardarAvance(avance);

      // La entrega programada refleja la revisión de su avance más reciente.
      if (avance.tareaId) {
        const ultimo = await tx.ultimoAvanceDeTarea(avance.tareaId);
        const tarea = await tx.bloquearTarea(avance.tareaId);
        if (tarea && ultimo?.id === avance.id && tarea.estado === 'entregado') {
          tarea.estado = dto.decision === 'revisado' ? 'aprobado' : 'observado';
          await tx.guardarTarea(tarea);
        }
      }
    });

    return this.vistaAvancePorId(avance.id);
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
