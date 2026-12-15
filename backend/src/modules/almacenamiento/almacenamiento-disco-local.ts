import { createReadStream } from 'node:fs';
import { mkdir, rm, stat, writeFile } from 'node:fs/promises';
import { dirname, isAbsolute, join, relative, resolve } from 'node:path';
import type { Readable } from 'node:stream';
import type { ConfigApp } from '../../config/entorno.js';
import { AlmacenamientoArchivos } from './almacenamiento-archivos.js';

/** Guarda los archivos en el disco local, bajo `UPLOADS_DIR`. */
export class AlmacenamientoDiscoLocal extends AlmacenamientoArchivos {
  private readonly raiz: string;

  constructor(config: ConfigApp) {
    super();
    this.raiz = resolve(config.UPLOADS_DIR);
  }

  /** Resuelve la clave dentro de la raíz; rechaza cualquier intento de salirse de ella. */
  private rutaDe(clave: string): string {
    const completa = resolve(join(this.raiz, clave));
    const relativa = relative(this.raiz, completa);
    if (!relativa || relativa.startsWith('..') || isAbsolute(relativa)) {
      throw new Error(`Clave de almacenamiento inválida: ${clave}`);
    }
    return completa;
  }

  async guardar(clave: string, contenido: Buffer) {
    const ruta = this.rutaDe(clave);
    await mkdir(dirname(ruta), { recursive: true });
    await writeFile(ruta, contenido, { flag: 'wx' });
  }

  async abrir(clave: string): Promise<Readable> {
    const ruta = this.rutaDe(clave);
    await stat(ruta); // lanza ENOENT si no existe, antes de empezar a transmitir
    return createReadStream(ruta);
  }

  async eliminar(clave: string) {
    await rm(this.rutaDe(clave), { force: true });
  }
}
