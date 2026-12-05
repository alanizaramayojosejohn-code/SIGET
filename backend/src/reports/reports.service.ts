import { ConflictException, ForbiddenException, Injectable, NotFoundException, StreamableFile } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { v7 as uuidv7 } from 'uuid';
import { FileStorage } from '../storage/file-storage.js';
import { validateUpload } from '../storage/uploads.js';
import { TesisService } from '../theses/theses.service.js';
import { Tesis } from '../theses/thesis.entity.js';
import type { User } from '../users/user.entity.js';
import { ThesisReport } from './thesis-report.entity.js';

/** Tipos de archivo del informe final. */
export const REPORT_FILE_TYPES = ['pdf', 'docx'] as const;

/**
 * Estados en los que el estudiante puede subir el informe final. Antes de eso la tesis aún no llega
 * a esa etapa; una vez con jurado el informe queda fijo, salvo que el jurado lo observe (vuelve a «observada»).
 */
export const REPORT_UPLOAD_STATUSES = ['en_desarrollo', 'observada', 'en_revision'];

export const reportView = (r: ThesisReport) => ({
  id: r.id,
  version: r.version,
  originalName: r.originalName,
  mimeType: r.mimeType,
  sizeBytes: r.sizeBytes,
  comment: r.comment,
  submittedAt: r.createdAt,
});

@Injectable()
export class ReportsService {
  constructor(
    @InjectRepository(ThesisReport) private readonly reports: Repository<ThesisReport>,
    private readonly db: DataSource,
    private readonly storage: FileStorage,
    private readonly theses: TesisService,
  ) {}

  /** Historial de versiones, de la más reciente a la más antigua. Lo ve quien tiene acceso a la tesis. */
  async list(user: User, thesisId: string) {
    await this.theses.acceder(user, thesisId);
    const rows = await this.reports.find({ where: { thesisId }, order: { version: 'DESC' } });
    return rows.map(reportView);
  }

  /** Última versión del informe, o `null`. Uso interno (la evaluación del jurado la necesita). */
  latest(thesisId: string) {
    return this.reports.findOne({ where: { thesisId }, order: { version: 'DESC' } });
  }

  async upload(user: User, thesisId: string, file: Express.Multer.File | undefined, comment?: string) {
    const thesis = await this.theses.acceder(user, thesisId);
    if (thesis.estudianteId !== user.id) {
      throw new ForbiddenException('Solo el estudiante de la tesis puede subir el informe final');
    }
    this.assertUploadable(thesis.estado);

    const { originalName, extension, mime } = validateUpload(file, REPORT_FILE_TYPES);

    const key = `reports/${thesis.id}/${uuidv7()}.${extension}`;
    await this.storage.save(key, file!.buffer);

    try {
      const saved = await this.db.transaction(async (tx) => {
        // Bloquea la tesis: dos subidas simultáneas no pueden tomar la misma versión, y el estado se relee.
        const locked = await tx.findOne(Tesis, { where: { id: thesis.id }, lock: { mode: 'pessimistic_write' } });
        if (!locked) throw new NotFoundException('Tesis no encontrada');
        this.assertUploadable(locked.estado);

        const last = (await tx.maximum(ThesisReport, 'version', { thesisId: thesis.id })) ?? 0;
        return tx.save(
          tx.create(ThesisReport, {
            thesisId: thesis.id,
            version: last + 1,
            originalName,
            storageKey: key,
            mimeType: mime,
            sizeBytes: file!.size,
            comment: comment?.trim() ?? '',
            uploadedBy: user.id,
          }),
        );
      });
      return reportView(saved);
    } catch (error) {
      await this.storage.remove(key); // no dejar archivos huérfanos si la base de datos rechazó la subida
      throw error;
    }
  }

  private assertUploadable(status: string) {
    if (REPORT_UPLOAD_STATUSES.includes(status)) return;
    throw new ConflictException(
      ['propuesta', 'tema_aprobado'].includes(status)
        ? 'El informe final se sube cuando la tesis está en desarrollo'
        : 'El informe ya está con el jurado o la tesis cerró su etapa: no admite nuevas versiones',
    );
  }

  async download(user: User, thesisId: string, reportId: string) {
    await this.theses.acceder(user, thesisId);
    const report = await this.reports.findOneBy({ id: reportId, thesisId });
    if (!report) throw new NotFoundException('Informe no encontrado');

    let stream;
    try {
      stream = await this.storage.open(report.storageKey);
    } catch {
      throw new NotFoundException('El archivo ya no está disponible');
    }
    const filename = encodeURIComponent(report.originalName).replace(/['()*]/g, (c) => `%${c.charCodeAt(0).toString(16)}`);
    return new StreamableFile(stream, {
      type: report.mimeType,
      disposition: `attachment; filename*=UTF-8''${filename}`,
    });
  }
}
