import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { ConfigApp } from '../../config/entorno.js';
import { AlmacenamientoDiscoLocal } from './almacenamiento-disco-local.js';

const leer = async (flujo: AsyncIterable<Buffer>) => {
  const trozos: Buffer[] = [];
  for await (const trozo of flujo) trozos.push(trozo);
  return Buffer.concat(trozos);
};

describe('AlmacenamientoDiscoLocal', () => {
  let dir: string;
  let almacen: AlmacenamientoDiscoLocal;

  beforeEach(async () => {
    dir = await mkdtemp(join(tmpdir(), 'siget-storage-'));
    almacen = new AlmacenamientoDiscoLocal({ UPLOADS_DIR: dir } as ConfigApp);
  });

  afterEach(async () => {
    await rm(dir, { recursive: true, force: true });
  });

  it('guarda y lee un archivo, creando las carpetas', async () => {
    await almacen.guardar('a/b/c.pdf', Buffer.from('hola'));
    expect((await leer(await almacen.abrir('a/b/c.pdf'))).toString()).toBe('hola');
  });

  it('no sobrescribe un archivo existente', async () => {
    await almacen.guardar('x.pdf', Buffer.from('1'));
    await expect(almacen.guardar('x.pdf', Buffer.from('2'))).rejects.toThrow();
  });

  it('borrar un archivo inexistente no falla', async () => {
    await expect(almacen.eliminar('no-existe.pdf')).resolves.toBeUndefined();
    await almacen.guardar('y.pdf', Buffer.from('1'));
    await almacen.eliminar('y.pdf');
    await expect(almacen.abrir('y.pdf')).rejects.toThrow();
  });

  it('rechaza claves que se salen de la carpeta de subidas', async () => {
    await expect(almacen.guardar('../fuera.txt', Buffer.from('x'))).rejects.toThrow('inválida');
    await expect(almacen.abrir('/etc/passwd')).rejects.toThrow();
    await expect(almacen.eliminar('a/../../fuera.txt')).rejects.toThrow('inválida');
  });
});
