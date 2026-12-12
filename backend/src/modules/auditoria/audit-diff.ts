import type { FieldChanges } from './registro-auditoria.entity.js';

/** Campos que no aportan al historial (ruido, marcas automáticas o datos de acceso). */
export const IGNORED_FIELDS: ReadonlySet<string> = new Set([
  'id',
  'createdAt',
  'updatedAt',
  'firebaseUid',
  'lastAccessAt',
]);

const same = (a: unknown, b: unknown) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

/** Campos que cambiaron entre `before` y `after` (ignora los que `after` no trae). */
export function diffFields(
  fields: string[],
  before: Record<string, unknown>,
  after: Record<string, unknown>,
): FieldChanges {
  const changes: FieldChanges = {};
  for (const field of fields) {
    if (IGNORED_FIELDS.has(field) || after[field] === undefined) continue;
    if (!same(before[field], after[field])) {
      changes[field] = { from: before[field] ?? null, to: after[field] ?? null };
    }
  }
  return changes;
}

/** Valores de una entidad recién creada (`from` null) o borrada (`to` null). */
export function snapshotFields(
  fields: string[],
  values: Record<string, unknown>,
  kind: 'create' | 'delete',
): FieldChanges {
  const changes: FieldChanges = {};
  for (const field of fields) {
    const value = values[field];
    if (IGNORED_FIELDS.has(field) || value === undefined) continue;
    changes[field] = kind === 'create' ? { from: null, to: value } : { from: value, to: null };
  }
  return changes;
}
