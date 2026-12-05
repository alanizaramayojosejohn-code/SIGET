import type { Readable } from 'node:stream';

/**
 * Dónde se guardan los archivos subidos. Es abstracta para poder cambiar el destino
 * (disco local hoy; Firebase Storage u otro después) sin tocar a quien la usa.
 */
export abstract class AlmacenamientoArchivos {
  /** Guarda el contenido bajo `clave` (relativa, generada por el servidor). */
  abstract guardar(clave: string, contenido: Buffer): Promise<void>;
  /** Abre el archivo para lectura; lanza si no existe. */
  abstract abrir(clave: string): Promise<Readable>;
  /** Borra el archivo. No falla si ya no existe. */
  abstract eliminar(clave: string): Promise<void>;
}
