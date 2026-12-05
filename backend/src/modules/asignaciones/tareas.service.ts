import type { Readable } from 'node:stream';
import { DataSource, Repository } from 'typeorm';
import { v7 as uuidv7 } from 'uuid';
import { ConflictError, ForbiddenError, NotFoundError } from '../../core/http/errors.js';
import type { TesisTutor } from '../../theses/thesis-tutor.entity.js';
import type { User } from '../../users/user.entity.js';
import { AlmacenamientoArchivos } from '../almacenamiento/almacenamiento-archivos.js';
import { validarSubida } from '../almacenamiento/subidas.js';
import { ENTREGABLE, type EstadoTarea } from './constantes.js';
import type { ConsultaTareas } from './dto/asignacion.dto.js';
import { Envio } from './entities/envio.entity.js';
import { Tarea } from './entities/tarea.entity.js';
import { vistaEnvio, vistaTarea } from './vistas.js';

const RELACIONES = {
  assignment: { creator: true, materials: true },
  thesis: { estudiante: true },
  submissions: true,
  reviews: { reviewer: true, submission: true },
  observations: { review: { reviewer: true, submission: true } },
} as const;

export interface ArchivoDescarga {
  contenido: Readable;
  tipoMime: string;
  nombre: string;
  disposicion: 'inline' | 'attachment';
}

/** Lógica de tareas: listado por rol, envío de versiones y descargas. */
export class TareasService {
  constructor(
    private readonly tareas: Repository<Tarea>,
    private readonly tutoresTesis: Repository<TesisTutor>,
    private readonly db: DataSource,
    private readonly almacenamiento: AlmacenamientoArchivos,
  ) {}

  // ── Lectura ──────────────────────────────────────────────────

  async listar(usuario: User, consulta: ConsultaTareas) {
    const { page: pagina, limit: limite, status: estado, thesisId: idTesis, createdBy: creadoPor } = consulta;
    const qb = this.tareas
      .createQueryBuilder('k')
      .innerJoinAndSelect('k.assignment', 'a')
      .innerJoinAndSelect('a.creator', 'c')
      .leftJoinAndSelect('a.materials', 'mat')
      .innerJoinAndSelect('k.thesis', 't')
      .innerJoinAndSelect('t.estudiante', 's')
      .leftJoinAndSelect('k.submissions', 'sub');

    if (usuario.role === 'universitario') qb.andWhere('t.estudianteId = :uid', { uid: usuario.id });
    else if (usuario.role === 'docente') {
      qb.andWhere('k.thesisId IN (SELECT thesis_id FROM thesis_tutors WHERE tutor_id = :uid)', { uid: usuario.id });
    } else if (usuario.role !== 'administrador') qb.andWhere('1 = 0');

    if (estado) qb.andWhere('k.status = :status', { status: estado });
    if (idTesis) qb.andWhere('k.thesisId = :thesisId', { thesisId: idTesis });
    if (creadoPor) qb.andWhere('a.createdBy = :createdBy', { createdBy: creadoPor });

    const [filas, total] = await qb
      .orderBy('a.dueAt', 'ASC')
      .addOrderBy('k.id', 'ASC')
      .skip((pagina - 1) * limite)
      .take(limite)
      .getManyAndCount();

    // Observaciones pendientes de cada tarea de la página, en una sola consulta.
    const pendientes = filas.length
      ? await this.db.query<{ task_id: string; n: number }[]>(
          `SELECT task_id, count(*)::int AS n FROM observations
           WHERE resolved = false AND task_id = ANY($1) GROUP BY task_id`,
          [filas.map((tarea) => tarea.id)],
        )
      : [];
    const abiertasPorTarea = new Map(pendientes.map((p) => [p.task_id, p.n]));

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
    const tarea = await this.tareas.findOne({ where: { id }, relations: RELACIONES });
    if (!tarea) throw new NotFoundError('Tarea no encontrada');
    return tarea;
  }

  /** Estudiante dueño, docente tutor de la tesis (o creador de la entrega) o administrador. */
  private async asegurarPuedeVer(usuario: User, tarea: Tarea) {
    if (usuario.role === 'administrador') return;
    if (usuario.role === 'universitario' && tarea.thesis.estudianteId === usuario.id) return;
    if (usuario.role === 'docente') {
      if (tarea.assignment.createdBy === usuario.id) return;
      if (await this.tutoresTesis.existsBy({ tesisId: tarea.thesisId, tutorId: usuario.id })) return;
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
      const envio = await this.db.transaction(async (tx) => {
        // Bloquea la tarea: dos subidas simultáneas no pueden tomar la misma versión.
        const bloqueada = await tx.findOne(Tarea, {
          where: { id: tarea.id },
          lock: { mode: 'pessimistic_write' },
        });
        if (!bloqueada) throw new NotFoundError('Tarea no encontrada');
        this.asegurarEntregable(bloqueada.status);

        const ultima = (await tx.maximum(Envio, 'version', { taskId: tarea.id })) ?? 0;
        const guardado = await tx.save(
          tx.create(Envio, {
            taskId: tarea.id,
            version: ultima + 1,
            originalName: nombreOriginal,
            storageKey: clave,
            mimeType: mime,
            sizeBytes: archivo!.size,
            comment: comentario?.trim() ?? '',
            late: Date.now() > tarea.assignment.dueAt.getTime(),
            submittedBy: usuario.id,
          }),
        );
        bloqueada.status = 'entregado';
        await tx.save(bloqueada);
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
