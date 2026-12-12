import type { Readable } from 'node:stream';
import { v7 as uuidv7 } from 'uuid';
import { ConflictError, ForbiddenError, NotFoundError } from '../../core/http/errors.js';
import type { TesisRepository } from '../tesis/tesis.repository.js';
import type { User } from '../usuarios/usuario.entity.js';
import { AlmacenamientoArchivos } from '../almacenamiento/almacenamiento-archivos.js';
import { validarSubida } from '../almacenamiento/subidas.js';
import { ENTREGABLE, type EstadoTarea } from './constantes.js';
import type { ConsultaTareas } from './dto/asignacion.dto.js';
import type { AsignacionesRepository } from './asignaciones.repository.js';
import type { Task } from './tarea.entity.js';
import { vistaEnvio, vistaTarea } from './vistas.js';

export interface ArchivoDescarga {
  contenido: Readable;
  tipoMime: string;
  nombre: string;
  disposicion: 'inline' | 'attachment';
}

/** Lógica de tareas: listado por rol, envío de versiones y descargas. */
export class TareasService {
  constructor(
    private readonly repo: AsignacionesRepository,
    private readonly tesis: TesisRepository,
    private readonly almacenamiento: AlmacenamientoArchivos,
  ) {}

  // ── Lectura ──────────────────────────────────────────────────

  async listar(usuario: User, consulta: ConsultaTareas) {
    const { pagina, limite } = consulta;
    const [filas, total] = await this.repo.listarTareas(usuario, consulta);

    // Observaciones pendientes de cada tarea de la página, en una sola consulta.
    const abiertasPorTarea = await this.repo.contarObservacionesAbiertas(filas.map((tarea) => tarea.id));

    return {
      data: filas.map((tarea) =>
        vistaTarea(Object.assign(tarea, { observacionesAbiertas: abiertasPorTarea.get(tarea.id) ?? 0 })),
      ),
      total,
      page: pagina,
      limit: limite,
    };
  }

  async obtener(usuario: User, id: string) {
    const tarea = await this.cargar(id);
    await this.asegurarPuedeVer(usuario, tarea);
    return vistaTarea(tarea);
  }

  private async cargar(id: string) {
    const tarea = await this.repo.buscarTarea(id);
    if (!tarea) throw new NotFoundError('Tarea no encontrada');
    return tarea;
  }

  /** Estudiante dueño, docente tutor de la tesis (o creador de la entrega) o administrador. */
  private async asegurarPuedeVer(usuario: User, tarea: Task) {
    if (usuario.role === 'administrador') return;
    if (usuario.role === 'universitario' && tarea.thesis.estudianteId === usuario.id) return;
    if (usuario.role === 'docente') {
      if (tarea.assignment.createdBy === usuario.id) return;
      if (await this.tesis.esTutor(tarea.thesisId, usuario.id)) return;
    }
    throw new ForbiddenError('No tienes acceso a esta tarea');
  }

  // ── Entrega de archivos ──────────────────────────────────────

  async enviar(usuario: User, id: string, archivo: Express.Multer.File | undefined, comentario?: string) {
    const tarea = await this.cargar(id);
    if (tarea.thesis.estudianteId !== usuario.id) throw new ForbiddenError('Esta tarea no es tuya');
    this.asegurarEntregable(tarea.status);

    const { nombreOriginal, extension, mime } = validarSubida(archivo, ['pdf', 'docx', 'zip']);

    const clave = `submissions/${tarea.id}/${uuidv7()}.${extension}`;
    await this.almacenamiento.guardar(clave, archivo!.buffer);

    try {
      const envio = await this.repo.transaccion(async (tx) => {
        // Bloquea la tarea: dos subidas simultáneas no pueden tomar la misma versión.
        const bloqueada = await tx.bloquearTarea(tarea.id);
        if (!bloqueada) throw new NotFoundError('Tarea no encontrada');
        this.asegurarEntregable(bloqueada.status);

        const ultima = await tx.ultimaVersionEnvio(tarea.id);
        const guardado = await tx.crearEnvio({
          taskId: tarea.id,
          version: ultima + 1,
          originalName: nombreOriginal,
          storageKey: clave,
          mimeType: mime,
          sizeBytes: archivo!.size,
          comment: comentario?.trim() ?? '',
          late: Date.now() > tarea.assignment.dueAt.getTime(),
          submittedBy: usuario.id,
        });
        bloqueada.status = 'entregado';
        await tx.guardarTarea(bloqueada);
        return guardado;
      });
      return vistaEnvio(envio);
    } catch (error) {
      await this.almacenamiento.eliminar(clave); // no dejar archivos huérfanos si la base de datos rechazó la entrega
      throw error;
    }
  }

  private asegurarEntregable(estado: EstadoTarea) {
    if (ENTREGABLE.includes(estado)) return;
    throw new ConflictError(
      estado === 'aprobado' ? 'Esta tarea ya fue aprobada' : 'Tu entrega anterior aún está en revisión',
    );
  }

  /** Archivo de ayuda de la entrega: lo ve quien puede ver la tarea. Las imágenes se sirven en línea. */
  async descargarMaterial(usuario: User, idTarea: string, idMaterial: string): Promise<ArchivoDescarga> {
    const tarea = await this.cargar(idTarea);
    await this.asegurarPuedeVer(usuario, tarea);

    const material = tarea.assignment.materials.find((m) => m.id === idMaterial);
    if (!material) throw new NotFoundError('Archivo de ayuda no encontrado');

    let contenido: Readable;
    try {
      contenido = await this.almacenamiento.abrir(material.storageKey);
    } catch {
      throw new NotFoundError('El archivo ya no está disponible');
    }
    const nombre = encodeURIComponent(material.originalName).replace(
      /['()*]/g,
      (c) => `%${c.charCodeAt(0).toString(16)}`,
    );
    return {
      contenido,
      tipoMime: material.mimeType,
      nombre,
      disposicion: material.kind === 'imagen' ? 'inline' : 'attachment',
    };
  }

  async descargar(usuario: User, idTarea: string, idEnvio: string): Promise<ArchivoDescarga> {
    const tarea = await this.cargar(idTarea);
    await this.asegurarPuedeVer(usuario, tarea);

    const envio = tarea.submissions.find((s) => s.id === idEnvio);
    if (!envio) throw new NotFoundError('Archivo no encontrado');

    let contenido: Readable;
    try {
      contenido = await this.almacenamiento.abrir(envio.storageKey);
    } catch {
      throw new NotFoundError('El archivo ya no está disponible');
    }
    const nombre = encodeURIComponent(envio.originalName).replace(
      /['()*]/g,
      (c) => `%${c.charCodeAt(0).toString(16)}`,
    );
    return { contenido, tipoMime: envio.mimeType, nombre, disposicion: 'attachment' };
  }
}
