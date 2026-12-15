import type { Readable } from 'node:stream';
import { ErrorProhibido, ErrorNoEncontrado } from '../../core/http/errores.js';
import type { TesisRepository } from '../tesis/tesis.repository.js';
import type { Usuario } from '../usuarios/usuario.entity.js';
import { AlmacenamientoArchivos } from '../almacenamiento/almacenamiento-archivos.js';
import type { ConsultaTareas } from './dto/asignacion.dto.js';
import type { AsignacionesRepository } from './asignaciones.repository.js';
import type { Tarea } from './tarea.entity.js';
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

  async listar(usuario: Usuario, consulta: ConsultaTareas) {
    const { pagina, limite } = consulta;
    const [filas, total] = await this.repo.listarTareas(usuario, consulta);
    return { datos: filas.map((tarea) => vistaTarea(tarea)), total, pagina, limite };
  }

  async obtener(usuario: Usuario, id: string) {
    const tarea = await this.cargar(id);
    await this.asegurarPuedeVer(usuario, tarea);
    return vistaTarea(tarea);
  }

  private async cargar(id: string) {
    const tarea = await this.repo.buscarTarea(id);
    if (!tarea) throw new ErrorNoEncontrado('Tarea no encontrada');
    return tarea;
  }

  /** Estudiante dueño, docente tutor de la tesis (o creador de la entrega) o administrador. */
  private async asegurarPuedeVer(usuario: Usuario, tarea: Tarea) {
    if (usuario.rol === 'administrador') return;
    if (usuario.rol === 'universitario' && tarea.tesis.estudianteId === usuario.id) return;
    if (usuario.rol === 'docente') {
      if (tarea.asignacion.creadoPor === usuario.id) return;
      if (await this.tesis.esTutor(tarea.tesisId, usuario.id)) return;
    }
    throw new ErrorProhibido('No tienes acceso a esta tarea');
  }

  /** Archivo de ayuda de la entrega: lo ve quien puede ver la tarea. Las imágenes se sirven en línea. */
  async descargarMaterial(usuario: Usuario, idTarea: string, idMaterial: string): Promise<ArchivoDescarga> {
    const tarea = await this.cargar(idTarea);
    await this.asegurarPuedeVer(usuario, tarea);

    const material = tarea.asignacion.materiales.find((m) => m.id === idMaterial);
    if (!material) throw new ErrorNoEncontrado('Archivo de ayuda no encontrado');

    let contenido: Readable;
    try {
      contenido = await this.almacenamiento.abrir(material.claveAlmacenamiento);
    } catch {
      throw new ErrorNoEncontrado('El archivo ya no está disponible');
    }
    const nombre = encodeURIComponent(material.nombreOriginal).replace(
      /['()*]/g,
      (c) => `%${c.charCodeAt(0).toString(16)}`,
    );
    return {
      contenido,
      tipoMime: material.tipoMime,
      nombre,
      disposicion: material.tipo === 'imagen' ? 'inline' : 'attachment',
    };
  }
}
