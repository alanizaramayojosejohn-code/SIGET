import type { Readable } from 'node:stream';
import { ForbiddenError, NotFoundError } from '../../core/http/errors.js';
import type { TesisRepository } from '../tesis/tesis.repository.js';
import type { User } from '../usuarios/usuario.entity.js';
import { AlmacenamientoArchivos } from '../almacenamiento/almacenamiento-archivos.js';
import type { ConsultaTareas } from './dto/asignacion.dto.js';
import type { AsignacionesRepository } from './asignaciones.repository.js';
import type { Task } from './tarea.entity.js';
import { vistaTarea } from './vistas.js';

export interface ArchivoDescarga {
  contenido: Readable;
  tipoMime: string;
  nombre: string;
  disposicion: 'inline' | 'attachment';
}

/**
 * Lógica de tareas (entregas programadas por estudiante): listado por rol y material de ayuda.
 * Los archivos que sube el estudiante son avances: se suben y revisan en el módulo de documentos.
 */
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
    return { data: filas.map((tarea) => vistaTarea(tarea)), total, page: pagina, limit: limite };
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
}
