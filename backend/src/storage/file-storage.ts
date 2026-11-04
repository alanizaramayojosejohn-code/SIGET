import type { Readable } from 'node:stream';

/**
 * Dónde se guardan los archivos subidos. Es abstracta para poder cambiar el destino
 * (disco local hoy; Firebase Storage u otro después) sin tocar a quien la usa.
 */
export abstract class FileStorage {
  /** Guarda el contenido bajo `key` (relativa, generada por el servidor). */
  abstract save(key: string, content: Buffer): Promise<void>;
  /** Abre el archivo para lectura; lanza si no existe. */
  abstract open(key: string): Promise<Readable>;
  /** Borra el archivo. No falla si ya no existe. */
  abstract remove(key: string): Promise<void>;
}
