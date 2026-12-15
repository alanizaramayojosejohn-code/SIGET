import { EntidadBase } from './entidad-base.js';

class Ejemplo extends EntidadBase {}

describe('BaseEntity', () => {
  it('genera un UUIDv7 al instanciar', () => {
    const { id } = new Ejemplo();
    expect(id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  });

  it('los ids son ordenables por tiempo de creación', async () => {
    const a = new Ejemplo().id;
    await new Promise((r) => setTimeout(r, 3));
    const b = new Ejemplo().id;
    expect(a < b).toBe(true);
  });
});
