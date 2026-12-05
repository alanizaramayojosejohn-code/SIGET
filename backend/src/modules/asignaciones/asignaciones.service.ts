import { DataSource, In, Repository } from 'typeorm';
import { v7 as uuidv7 } from 'uuid';
import { BadRequestError, ConflictError, ForbiddenError, NotFoundError } from '../../core/http/errors.js';
import { logger } from '../../core/logger.js';
import type { TesisTutor } from '../../theses/thesis-tutor.entity.js';
import type { Tesis } from '../../theses/thesis.entity.js';
import type { User } from '../../users/user.entity.js';
import { AlmacenamientoArchivos } from '../almacenamiento/almacenamiento-archivos.js';
import { validarSubida } from '../almacenamiento/subidas.js';
import { MAX_MATERIALES, TIPOS_MATERIAL, TIPOS_MATERIAL_IMAGEN, type TipoMaterial } from './constantes.js';
import type { ActualizarAsignacionDto, ConsultaPagina, CrearAsignacionDto } from './dto/asignacion.dto.js';
import { Assignment } from '../../assignments/assignment.entity.js';
import { AssignmentMaterial } from '../../assignments/assignment-material.entity.js';
import { Task } from '../../assignments/task.entity.js';
import { vistaAsignacion, vistaMaterial, vistaTarea } from './vistas.js';

/** Lógica de entregas: alta, edición, material de ayuda y borrado. */
export class AsignacionesService {
  constructor(
    private readonly asignaciones: Repository<Assignment>,
    private readonly tesis: Repository<Tesis>,
    private readonly tutoresTesis: Repository<TesisTutor>,
    private readonly db: DataSource,
    private readonly almacenamiento: AlmacenamientoArchivos,
  ) {}

  async crear(usuario: User, dto: CrearAsignacionDto) {
    const { title: titulo, description: descripcion, dueAt: fechaLimite, thesisIds: idsTesis } = dto;
    await this.asegurarPuedeAsignar(usuario, idsTesis);

    const id = await this.db.transaction(async (tx) => {
      const asignacion = await tx.save(
        tx.create(Assignment, {
          title: titulo.trim(),
          description: descripcion?.trim() ?? '',
          dueAt: new Date(fechaLimite),
          createdBy: usuario.id,
        }),
      );
      for (const idTesis of idsTesis) {
        await tx.save(tx.create(Task, { assignmentId: asignacion.id, thesisId: idTesis }));
      }
      return asignacion.id;
    });
    return this.obtener(usuario, id);
  }

  async listar(usuario: User, consulta: ConsultaPagina) {
    const { page: pagina, limit: limite } = consulta;
    const [filas, total] = await this.asignaciones.findAndCount({
      where: usuario.role === 'administrador' ? {} : { createdBy: usuario.id },
      relations: { creator: true, tasks: true, materials: true },
      order: { dueAt: 'DESC', id: 'DESC' },
      skip: (pagina - 1) * limite,
      take: limite,
    });
    return { data: filas.map(vistaAsignacion), total, page: pagina, limit: limite };
  }

  async obtener(usuario: User, id: string) {
    const asignacion = await this.cargar(usuario, id);
    return {
      ...vistaAsignacion(asignacion),
      tasks: asignacion.tasks.map((tarea) => {
        tarea.assignment = asignacion; // para que la vista de la tarea conozca su entrega y creador
        return vistaTarea(tarea);
      }),
    };
  }

  async actualizar(usuario: User, id: string, dto: ActualizarAsignacionDto) {
    const asignacion = await this.cargar(usuario, id);
    const { title: titulo, description: descripcion, dueAt: fechaLimite, thesisIds: idsTesis } = dto;

    let agregar: string[] = [];
    let quitar: Task[] = [];
    if (idsTesis) {
      const deseadas = new Set(idsTesis);
      const actuales = new Set(asignacion.tasks.map((tarea) => tarea.thesisId));
      agregar = idsTesis.filter((idTesis) => !actuales.has(idTesis));
      quitar = asignacion.tasks.filter((tarea) => !deseadas.has(tarea.thesisId));
      if (quitar.some((tarea) => tarea.submissions.length > 0)) {
        throw new ConflictError('No puedes quitar a un estudiante que ya subió archivos');
      }
      await this.asegurarPuedeAsignar(usuario, agregar);
    }

    await this.db.transaction(async (tx) => {
      const cambios: Partial<Asignacion> = {};
      if (titulo !== undefined) cambios.title = titulo.trim();
      if (descripcion !== undefined) cambios.description = descripcion.trim();
      if (fechaLimite !== undefined) cambios.dueAt = new Date(fechaLimite);
      if (Object.keys(cambios).length) await tx.save(Assignment, { id, ...cambios });

      if (quitar.length) await tx.remove(quitar);
      for (const idTesis of agregar) {
        await tx.save(tx.create(Task, { assignmentId: id, thesisId: idTesis }));
      }
    });
    return this.obtener(usuario, id);
  }

  async eliminar(usuario: User, id: string) {
    const asignacion = await this.cargar(usuario, id);
    const claves = [
      ...asignacion.tasks.flatMap((tarea) => tarea.submissions.map((envio) => envio.storageKey)),
      ...asignacion.materials.map((material) => material.storageKey),
    ];

    await this.asignaciones.remove(asignacion);

    // El borrado de archivos es de mejor esfuerzo: un huérfano en disco no debe fallar la petición.
    await Promise.all(
      claves.map((clave) =>
        this.almacenamiento
          .eliminar(clave)
          .catch((error: unknown) => logger.warn(`No se pudo borrar ${clave}: ${String(error)}`)),
      ),
    );
  }

  // ── Material de ayuda ────────────────────────────────────────

  async agregarMaterial(usuario: User, id: string, archivo: Express.Multer.File | undefined) {
    const asignacion = await this.cargar(usuario, id);
    if (asignacion.materials.length >= MAX_MATERIALES) {
      throw new ConflictError(`Una entrega admite hasta ${MAX_MATERIALES} archivos de ayuda`);
    }

    const { nombreOriginal, extension, mime } = validarSubida(archivo, TIPOS_MATERIAL);
    const tipo: TipoMaterial = (TIPOS_MATERIAL_IMAGEN as readonly string[]).includes(extension)
      ? 'imagen'
      : 'documento';

    const clave = `materials/${id}/${uuidv7()}.${extension}`;
    await this.almacenamiento.guardar(clave, archivo!.buffer);
    try {
      const repositorio = this.db.getRepository(AssignmentMaterial);
      const guardado = await repositorio.save(
        repositorio.create({
          assignmentId: id,
          originalName: nombreOriginal,
          storageKey: clave,
          mimeType: mime,
          sizeBytes: archivo!.size,
          kind: tipo,
        }),
      );
      return vistaMaterial(guardado);
    } catch (error) {
      await this.almacenamiento.eliminar(clave); // no dejar archivos huérfanos si la base de datos lo rechazó
      throw error;
    }
  }

  async quitarMaterial(usuario: User, id: string, idMaterial: string) {
    const asignacion = await this.cargar(usuario, id);
    const material = asignacion.materials.find((m) => m.id === idMaterial);
    if (!material) throw new NotFoundError('Archivo de ayuda no encontrado');

    await this.db.getRepository(AssignmentMaterial).remove(material);
    await this.almacenamiento
      .eliminar(material.storageKey)
      .catch((error: unknown) => logger.warn(`No se pudo borrar ${material.storageKey}: ${String(error)}`));
  }

  /** Carga la entrega con todo su detalle; solo su creador o un administrador. */
  private async cargar(usuario: User, id: string) {
    const asignacion = await this.asignaciones.findOne({
      where: { id },
      relations: { creator: true, materials: true, tasks: { thesis: { estudiante: true }, submissions: true } },
    });
    if (!asignacion) throw new NotFoundError('Entrega no encontrada');
    if (usuario.role !== 'administrador' && asignacion.createdBy !== usuario.id) {
      throw new ForbiddenError('Esta entrega la creó otro docente');
    }
    return asignacion;
  }

  /** Las tesis deben existir y, para un docente, ser tesis donde es tutor. */
  private async asegurarPuedeAsignar(usuario: User, idsTesis: string[]) {
    if (!idsTesis.length) return;

    const encontradas = await this.tesis.countBy({ id: In(idsTesis) });
    if (encontradas !== idsTesis.length) throw new BadRequestError('Alguna de las tesis no existe');

    if (usuario.role !== 'administrador') {
      const propias = await this.tutoresTesis.countBy({ tutorId: usuario.id, tesisId: In(idsTesis) });
      if (propias !== idsTesis.length) {
        throw new ForbiddenError('Solo puedes asignar entregas a estudiantes que tutoras');
      }
    }
  }
}
