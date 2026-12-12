import { limpiarNombreArchivo, validarSubida } from './subidas.js';

const file = (name: string, content: Buffer | string): Express.Multer.File =>
  ({ originalname: name, buffer: Buffer.from(content), size: Buffer.from(content).length }) as Express.Multer.File;

describe('validarSubida', () => {
  it('acepta un PDF y un DOCX por su firma', () => {
    expect(validarSubida(file('a.pdf', '%PDF-1.4 x'), ['pdf'])).toMatchObject({ extension: 'pdf', mime: 'application/pdf' });
    expect(validarSubida(file('b.DOCX', Buffer.from([0x50, 0x4b, 0x03, 0x04, 1])), ['pdf', 'docx']).extension).toBe('docx');
  });

  it('acepta imágenes y presentaciones por su firma', () => {
    const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 1]);
    expect(validarSubida(file('a.png', png), ['png'])).toMatchObject({ extension: 'png', mime: 'image/png' });
    expect(validarSubida(file('b.JPG', Buffer.from([0xff, 0xd8, 0xff, 0xe0])), ['jpg']).mime).toBe('image/jpeg');
    expect(validarSubida(file('c.webp', 'RIFFxxxxWEBP'), ['webp']).mime).toBe('image/webp');
    expect(validarSubida(file('d.pptx', Buffer.from([0x50, 0x4b, 0x03, 0x04, 1])), ['pptx']).extension).toBe('pptx');
  });

  it('rechaza una imagen cuyo contenido no es de imagen', () => {
    expect(() => validarSubida(file('falsa.png', '%PDF-1.4'), ['png'])).toThrow('no corresponde');
  });

  it('rechaza extensiones fuera de la lista permitida', () => {
    expect(() => validarSubida(file('a.zip', Buffer.from([0x50, 0x4b, 0x03, 0x04])), ['pdf', 'docx'])).toThrow('PDF, DOCX');
    expect(() => validarSubida(file('virus.exe', 'MZ'), ['pdf'])).toThrow('Solo se admiten');
  });

  it('rechaza contenido que no coincide con la extensión', () => {
    expect(() => validarSubida(file('falso.pdf', 'no es pdf'), ['pdf'])).toThrow('no corresponde');
  });

  it('rechaza archivo ausente o vacío', () => {
    expect(() => validarSubida(undefined, ['pdf'])).toThrow('Adjunta un archivo');
    expect(() => validarSubida(file('vacio.pdf', ''), ['pdf'])).toThrow('no corresponde');
  });
});

describe('limpiarNombreArchivo', () => {
  it('quita rutas y caracteres de control', () => {
    expect(limpiarNombreArchivo('../../etc/passwd')).toBe('.._.._etc_passwd');
    expect(limpiarNombreArchivo('a\u0000b.pdf')).toBe('a_b.pdf');
  });

  it('corrige los nombres con tildes que multer entrega en latin1', () => {
    expect(limpiarNombreArchivo(Buffer.from('Informe ñ.pdf', 'utf8').toString('latin1'))).toBe('Informe ñ.pdf');
  });
});
