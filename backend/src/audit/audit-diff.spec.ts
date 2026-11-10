import { diffFields, snapshotFields } from './audit-diff.js';

describe('diffFields', () => {
  it('devuelve solo los campos que cambiaron, con valor anterior y nuevo', () => {
    const changes = diffFields(
      ['title', 'line', 'status'],
      { title: 'Tema viejo', line: 'IA', status: 'propuesta' },
      { title: 'Tema nuevo', line: 'IA', status: 'tema_aprobado' },
    );
    expect(changes).toEqual({
      title: { from: 'Tema viejo', to: 'Tema nuevo' },
      status: { from: 'propuesta', to: 'tema_aprobado' },
    });
  });

  it('ignora marcas automáticas y datos de acceso', () => {
    const changes = diffFields(
      ['updatedAt', 'lastAccessAt', 'firebaseUid', 'name'],
      { updatedAt: 1, lastAccessAt: 1, firebaseUid: 'a', name: 'A' },
      { updatedAt: 2, lastAccessAt: 2, firebaseUid: 'b', name: 'B' },
    );
    expect(changes).toEqual({ name: { from: 'A', to: 'B' } });
  });

  it('compara fechas por valor y omite lo que after no trae', () => {
    const d = new Date('2026-01-01T00:00:00Z');
    const changes = diffFields(['dueAt', 'title'], { dueAt: d, title: 'x' }, { dueAt: new Date(d), title: undefined });
    expect(changes).toEqual({});
  });
});

describe('snapshotFields', () => {
  it('al crear deja from en null y omite campos ignorados', () => {
    expect(snapshotFields(['id', 'title', 'createdAt'], { id: '1', title: 'T', createdAt: new Date() }, 'create')).toEqual({
      title: { from: null, to: 'T' },
    });
  });

  it('al borrar deja to en null', () => {
    expect(snapshotFields(['role'], { role: 'asesor' }, 'delete')).toEqual({ role: { from: 'asesor', to: null } });
  });
});
