import multer from 'multer';
import type { ConfigApp } from '../../config/entorno.js';

/**
 * Subida de un único archivo en memoria, con el límite configurado.
 * El servicio decide dónde persistirlo (igual que `MulterModule` + `FileInterceptor`).
 */
export function subirUnArchivo(config: ConfigApp, field = 'file') {
  return multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: config.MAX_UPLOAD_MB * 1024 * 1024, files: 1 },
  }).single(field);
}
