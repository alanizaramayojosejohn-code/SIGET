import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { ConfigService } from '@nestjs/config';
import { LocalDiskStorage } from './local-disk.storage.js';

const chunks = async (stream: AsyncIterable<Buffer>) => Buffer.concat(await Array.fromAsync(stream));

describe('LocalDiskStorage', () => {
  let dir: string;
  let storage: LocalDiskStorage;

  beforeEach(async () => {
    dir = await mkdtemp(join(tmpdir(), 'siget-storage-'));
    storage = new LocalDiskStorage({ get: () => dir } as unknown as ConfigService);
  });

  afterEach(async () => {
    await rm(dir, { recursive: true, force: true });
  });

  it('guarda y lee un archivo, creando las carpetas', async () => {
    await storage.save('a/b/c.pdf', Buffer.from('hola'));
    expect((await chunks(await storage.open('a/b/c.pdf'))).toString()).toBe('hola');
  });

  it('no sobrescribe un archivo existente', async () => {
    await storage.save('x.pdf', Buffer.from('1'));
    await expect(storage.save('x.pdf', Buffer.from('2'))).rejects.toThrow();
  });

  it('borrar un archivo inexistente no falla', async () => {
    await expect(storage.remove('no-existe.pdf')).resolves.toBeUndefined();
    await storage.save('y.pdf', Buffer.from('1'));
    await storage.remove('y.pdf');
    await expect(storage.open('y.pdf')).rejects.toThrow();
  });

  it('rechaza claves que se salen de la carpeta de subidas', async () => {
    await expect(storage.save('../fuera.txt', Buffer.from('x'))).rejects.toThrow('inválida');
    await expect(storage.open('/etc/passwd')).rejects.toThrow();
    await expect(storage.remove('a/../../fuera.txt')).rejects.toThrow('inválida');
  });
});
