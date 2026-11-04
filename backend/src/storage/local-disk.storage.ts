import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createReadStream } from 'node:fs';
import { mkdir, rm, stat, writeFile } from 'node:fs/promises';
import { dirname, isAbsolute, join, relative, resolve } from 'node:path';
import type { Readable } from 'node:stream';
import { FileStorage } from './file-storage.js';

@Injectable()
export class LocalDiskStorage extends FileStorage {
  private readonly root: string;

  constructor(config: ConfigService) {
    super();
    this.root = resolve(config.get<string>('UPLOADS_DIR')!);
  }

  /** Resuelve la clave dentro de la raíz; rechaza cualquier intento de salirse de ella. */
  private pathOf(key: string): string {
    const full = resolve(join(this.root, key));
    const rel = relative(this.root, full);
    if (!rel || rel.startsWith('..') || isAbsolute(rel)) {
      throw new Error(`Clave de almacenamiento inválida: ${key}`);
    }
    return full;
  }

  async save(key: string, content: Buffer) {
    const path = this.pathOf(key);
    await mkdir(dirname(path), { recursive: true });
    await writeFile(path, content, { flag: 'wx' });
  }

  async open(key: string): Promise<Readable> {
    const path = this.pathOf(key);
    await stat(path); // lanza ENOENT si no existe, antes de empezar a transmitir
    return createReadStream(path);
  }

  async remove(key: string) {
    await rm(this.pathOf(key), { force: true });
  }
}
