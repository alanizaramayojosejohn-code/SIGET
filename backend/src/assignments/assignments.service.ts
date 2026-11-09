import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, In, Repository } from 'typeorm';
import { v7 as uuidv7 } from 'uuid';
import { FileStorage } from '../storage/file-storage.js';
import { validateUpload } from '../storage/uploads.js';
import { ThesisTutor } from '../theses/thesis-tutor.entity.js';
import { Thesis } from '../theses/thesis.entity.js';
import type { User } from '../users/user.entity.js';
import { MATERIAL_IMAGE_TYPES, MATERIAL_TYPES, MAX_MATERIALS, type MaterialKind } from './assignment.constants.js';
import { AssignmentMaterial } from './assignment-material.entity.js';
import { Assignment } from './assignment.entity.js';
import type { CreateAssignmentDto, PageQuery, UpdateAssignmentDto } from './dto/assignment.dto.js';
import { Task } from './task.entity.js';
import { assignmentView, materialView, taskView } from './views.js';

@Injectable()
export class AssignmentsService {
  private readonly logger = new Logger(AssignmentsService.name);

  constructor(
    @InjectRepository(Assignment) private readonly assignments: Repository<Assignment>,
    @InjectRepository(Thesis) private readonly theses: Repository<Thesis>,
    @InjectRepository(ThesisTutor) private readonly thesisTutors: Repository<ThesisTutor>,
    private readonly db: DataSource,
    private readonly storage: FileStorage,
  ) {}

  async create(user: User, dto: CreateAssignmentDto) {
    await this.assertCanAssign(user, dto.thesisIds);

    const id = await this.db.transaction(async (tx) => {
      const assignment = await tx.save(
        tx.create(Assignment, {
          title: dto.title.trim(),
          description: dto.description?.trim() ?? '',
          dueAt: new Date(dto.dueAt),
          createdBy: user.id,
        }),
      );
      for (const thesisId of dto.thesisIds) {
        await tx.save(tx.create(Task, { assignmentId: assignment.id, thesisId }));
      }
      return assignment.id;
    });
    return this.get(user, id);
  }

  async list(user: User, query: PageQuery) {
    const [rows, total] = await this.assignments.findAndCount({
      where: user.role === 'administrador' ? {} : { createdBy: user.id },
      relations: { creator: true, tasks: true, materials: true },
      order: { dueAt: 'DESC', id: 'DESC' },
      skip: (query.page - 1) * query.limit,
      take: query.limit,
    });
    return { data: rows.map(assignmentView), total, page: query.page, limit: query.limit };
  }

  async get(user: User, id: string) {
    const assignment = await this.load(user, id);
    return {
      ...assignmentView(assignment),
      tasks: assignment.tasks.map((t) => {
        t.assignment = assignment; // para que la vista de la tarea conozca su entrega y creador
        return taskView(t);
      }),
    };
  }

  async update(user: User, id: string, dto: UpdateAssignmentDto) {
    const assignment = await this.load(user, id);

    let toAdd: string[] = [];
    let toRemove: Task[] = [];
    if (dto.thesisIds) {
      const wanted = new Set(dto.thesisIds);
      const current = new Set(assignment.tasks.map((t) => t.thesisId));
      toAdd = dto.thesisIds.filter((tid) => !current.has(tid));
      toRemove = assignment.tasks.filter((t) => !wanted.has(t.thesisId));
      if (toRemove.some((t) => t.submissions.length > 0)) {
        throw new ConflictException('No puedes quitar a un estudiante que ya subió archivos');
      }
      await this.assertCanAssign(user, toAdd);
    }

    await this.db.transaction(async (tx) => {
      const changes: Partial<Assignment> = {};
      if (dto.title !== undefined) changes.title = dto.title.trim();
      if (dto.description !== undefined) changes.description = dto.description.trim();
      if (dto.dueAt !== undefined) changes.dueAt = new Date(dto.dueAt);
      if (Object.keys(changes).length) await tx.update(Assignment, id, changes);

      if (toRemove.length) await tx.delete(Task, { id: In(toRemove.map((t) => t.id)) });
      for (const thesisId of toAdd) {
        await tx.save(tx.create(Task, { assignmentId: id, thesisId }));
      }
    });
    return this.get(user, id);
  }

  async remove(user: User, id: string) {
    const assignment = await this.load(user, id);
    const keys = [
      ...assignment.tasks.flatMap((t) => t.submissions.map((s) => s.storageKey)),
      ...assignment.materials.map((m) => m.storageKey),
    ];

    await this.assignments.delete({ id });

    // El borrado de archivos es de mejor esfuerzo: un huérfano en disco no debe fallar la petición.
    await Promise.all(
      keys.map((key) =>
        this.storage.remove(key).catch((error: unknown) => this.logger.warn(`No se pudo borrar ${key}: ${String(error)}`)),
      ),
    );
  }

  // ── Material de ayuda ────────────────────────────────────────

  async addMaterial(user: User, id: string, file: Express.Multer.File | undefined) {
    const assignment = await this.load(user, id);
    if (assignment.materials.length >= MAX_MATERIALS) {
      throw new ConflictException(`Una entrega admite hasta ${MAX_MATERIALS} archivos de ayuda`);
    }

    const { originalName, extension, mime } = validateUpload(file, MATERIAL_TYPES);
    const kind: MaterialKind = (MATERIAL_IMAGE_TYPES as readonly string[]).includes(extension) ? 'imagen' : 'documento';

    const key = `materials/${id}/${uuidv7()}.${extension}`;
    await this.storage.save(key, file!.buffer);
    try {
      const repo = this.db.getRepository(AssignmentMaterial);
      const saved = await repo.save(
        repo.create({ assignmentId: id, originalName, storageKey: key, mimeType: mime, sizeBytes: file!.size, kind }),
      );
      return materialView(saved);
    } catch (error) {
      await this.storage.remove(key); // no dejar archivos huérfanos si la base de datos lo rechazó
      throw error;
    }
  }

  async removeMaterial(user: User, id: string, materialId: string) {
    const assignment = await this.load(user, id);
    const material = assignment.materials.find((m) => m.id === materialId);
    if (!material) throw new NotFoundException('Archivo de ayuda no encontrado');

    await this.db.getRepository(AssignmentMaterial).delete({ id: material.id });
    await this.storage
      .remove(material.storageKey)
      .catch((error: unknown) => this.logger.warn(`No se pudo borrar ${material.storageKey}: ${String(error)}`));
  }

  /** Carga la entrega con todo su detalle; solo su creador o un administrador. */
  private async load(user: User, id: string) {
    const assignment = await this.assignments.findOne({
      where: { id },
      relations: { creator: true, materials: true, tasks: { thesis: { student: true }, submissions: true } },
    });
    if (!assignment) throw new NotFoundException('Entrega no encontrada');
    if (user.role !== 'administrador' && assignment.createdBy !== user.id) {
      throw new ForbiddenException('Esta entrega la creó otro docente');
    }
    return assignment;
  }

  /** Las tesis deben existir y, para un docente, ser tesis donde es tutor. */
  private async assertCanAssign(user: User, thesisIds: string[]) {
    if (!thesisIds.length) return;

    const found = await this.theses.countBy({ id: In(thesisIds) });
    if (found !== thesisIds.length) throw new BadRequestException('Alguna de las tesis no existe');

    if (user.role !== 'administrador') {
      const mine = await this.thesisTutors.countBy({ tutorId: user.id, thesisId: In(thesisIds) });
      if (mine !== thesisIds.length) {
        throw new ForbiddenException('Solo puedes asignar entregas a estudiantes que tutoras');
      }
    }
  }
}
