import multer from 'multer';
import type { AppConfig } from '../../config/env.js';

/**
 * Subida de un único archivo en memoria, con el límite configurado.
 * El servicio decide dónde persistirlo (igual que `MulterModule` + `FileInterceptor`).
 */
export function uploadSingle(config: AppConfig, field = 'file') {
  return multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: config.MAX_UPLOAD_MB * 1024 * 1024, files: 1 },
  }).single(field);
}
