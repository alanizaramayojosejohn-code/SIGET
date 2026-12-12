import type { Readable } from 'node:stream';
import { DataSource, Repository } from 'typeorm';
import { v7 as uuidv7 } from 'uuid';
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
} from '../../core/http/errors.js';
import { Tesis } from '../tesis/tesis.entity.js';
import type { User } from '../usuarios/usuario.entity.js';
import { AlmacenamientoArchivos } from '../almacenamiento/almacenamiento-archivos.js';
import { validarSubida } from '../almacenamiento/subidas.js';
import type { TesisService } from '../tesis/tesis.service.js';
import { ThesisReport } from './informe-tesis.entity.js';

/** Tipos de archivo del informe final. */
export const TIPOS_INFORME = ['pdf', 'docx'] as const;

/**
 * Estados en los que el estudiante puede subir el informe final. Antes de eso la tesis aún no llega
 * a esa etapa; una vez con jurado el informe queda fijo, salvo que el jurado lo observe (vuelve a «observada»).
 */
export const ESTADOS_SUBIDA_INFORME = [
  'en_desarrollo',
  'observada',
  'en_revision',
];

export interface ArchivoDescarga {
  contenido: Readable;
  tipoMime: string;
  nombre: string;
  disposicion: 'inline' | 'attachment';
}

export const vistaInforme = (r: ThesisReport) => ({
  id: r.id,
  version: r.version,
  originalName: r.originalName,
  mimeType: r.mimeType,
  sizeBytes: r.sizeBytes,
  comment: r.comment,
  submittedAt: r.createdAt,
});

/** Informe final de la tesis: versiones, subida del estudiante y descarga. */
export class ReportesService {
  constructor(
    private readonly informes: Repository<ThesisReport>,
    private readonly db: DataSource,
    private readonly almacenamiento: AlmacenamientoArchivos,
    private readonly tesis: TesisService,
  ) {}

  /** Historial de versiones, de la más reciente a la más antigua. Lo ve quien tiene acceso a la tesis. */
  async listar(usuario: User, idTesis: string) {
    await this.tesis.acceder(usuario, idTesis);
    const filas = await this.informes.find({
      where: { thesisId: idTesis },
      order: { version: 'DESC' },
    });
    return filas.map(vistaInforme);
  }

  /** Última versión del informe, o `null`. Uso interno (la evaluación del jurado la necesita). */
  ultima(idTesis: string) {
    return this.informes
      .findOne({ where: { thesisId: idTesis }, order: { version: 'DESC' } })
      .then((informe) => (informe ? vistaInforme(informe) : null));
  }

  async subir(
    usuario: User,
    idTesis: string,
    archivo: Express.Multer.File | undefined,
    comentario?: string,
  ) {
    const tesis = await this.tesis.acceder(usuario, idTesis);
    if (tesis.estudianteId !== usuario.id) {
      throw new ForbiddenError(
        'Solo el estudiante de la tesis puede subir el informe final',
      );
    }
    this.asegurarSubible(tesis.estado);

    const { nombreOriginal, extension, mime } = validarSubida(
      archivo,
      TIPOS_INFORME,
    );

    const clave = `reports/${tesis.id}/${uuidv7()}.${extension}`;
    await this.almacenamiento.guardar(clave, archivo!.buffer);

    try {
      const guardado = await this.db.transaction(async (tx) => {
        // Bloquea la tesis: dos subidas simultáneas no pueden tomar la misma versión, y el estado se relee.
        const bloqueada = await tx.findOne(Tesis, {
          where: { id: tesis.id },
          lock: { mode: 'pessimistic_write' },
        });
        if (!bloqueada) throw new NotFoundError('Tesis no encontrada');
        this.asegurarSubible(bloqueada.estado);

        const ultima =
          (await tx.maximum(ThesisReport, 'version', { thesisId: tesis.id })) ??
          0;
        return tx.save(
          tx.create(ThesisReport, {
            thesisId: tesis.id,
            version: ultima + 1,
            originalName: nombreOriginal,
            storageKey: clave,
            mimeType: mime,
            sizeBytes: archivo!.size,
            comment: comentario?.trim() ?? '',
            uploadedBy: usuario.id,
          }),
        );
      });
      return vistaInforme(guardado);
    } catch (error) {
      await this.almacenamiento.eliminar(clave); // no dejar archivos huérfanos si la base de datos rechazó la subida
      throw error;
    }
  }

  private asegurarSubible(estado: string) {
    if (ESTADOS_SUBIDA_INFORME.includes(estado)) return;
    throw new ConflictError(
      ['propuesta', 'tema_aprobado'].includes(estado)
        ? 'El informe final se sube cuando la tesis está en desarrollo'
        : 'El informe ya está con el jurado o la tesis cerró su etapa: no admite nuevas versiones',
    );
  }

  async descargar(
    usuario: User,
    idTesis: string,
    idInforme: string,
  ): Promise<ArchivoDescarga> {
    await this.tesis.acceder(usuario, idTesis);
    const informe = await this.informes.findOneBy({
      id: idInforme,
      thesisId: idTesis,
    });
    if (!informe) throw new NotFoundError('Informe no encontrado');

    let contenido: Readable;
    try {
      contenido = await this.almacenamiento.abrir(informe.storageKey);
    } catch {
      throw new NotFoundError('El archivo ya no está disponible');
    }
    const nombre = encodeURIComponent(informe.originalName).replace(
      /['()*]/g,
      (c) => `%${c.charCodeAt(0).toString(16)}`,
    );
    return {
      contenido,
      tipoMime: informe.mimeType,
      nombre,
      disposicion: 'attachment',
    };
  }
}
