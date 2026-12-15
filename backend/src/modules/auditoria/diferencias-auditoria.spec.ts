import { diferenciarCampos, instantaneaCampos } from './diferencias-auditoria.js';

describe('diferenciarCampos', () => {
  it('devuelve solo los campos que cambiaron, con valor anterior y nuevo', () => {
    const cambios = diferenciarCampos(
      ['titulo', 'linea', 'estado'],
      { titulo: 'Tema viejo', linea: 'IA', estado: 'propuesta' },
      { titulo: 'Tema nuevo', linea: 'IA', estado: 'tema_aprobado' },
    );
    expect(cambios).toEqual({
      titulo: { desde: 'Tema viejo', hasta: 'Tema nuevo' },
      estado: { desde: 'propuesta', hasta: 'tema_aprobado' },
    });
  });

  it('ignora marcas automáticas y datos de acceso', () => {
    const cambios = diferenciarCampos(
      ['actualizadoEn', 'ultimoAccesoEn', 'uidFirebase', 'nombre'],
      { actualizadoEn: 1, ultimoAccesoEn: 1, uidFirebase: 'a', nombre: 'A' },
      { actualizadoEn: 2, ultimoAccesoEn: 2, uidFirebase: 'b', nombre: 'B' },
    );
    expect(cambios).toEqual({ nombre: { desde: 'A', hasta: 'B' } });
  });

  it('compara fechas por valor y omite lo que `despues` no trae', () => {
    const d = new Date('2026-01-01T00:00:00Z');
    const cambios = diferenciarCampos(
      ['venceEn', 'titulo'],
      { venceEn: d, titulo: 'x' },
      { venceEn: new Date(d), titulo: undefined },
    );
    expect(cambios).toEqual({});
  });
});

describe('instantaneaCampos', () => {
  it('al crear deja `desde` en null y omite campos ignorados', () => {
    expect(
      instantaneaCampos(['id', 'titulo', 'creadoEn'], { id: '1', titulo: 'T', creadoEn: new Date() }, 'crear'),
    ).toEqual({ titulo: { desde: null, hasta: 'T' } });
  });

  it('al eliminar deja `hasta` en null', () => {
    expect(instantaneaCampos(['rol'], { rol: 'asesor' }, 'eliminar')).toEqual({ rol: { desde: 'asesor', hasta: null } });
  });
});
