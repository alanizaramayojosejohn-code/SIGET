import type { CambiosCampos } from './registro-auditoria.entity.js';

/** Campos que no aportan al historial (ruido, marcas automáticas o datos de acceso). */
export const CAMPOS_IGNORADOS: ReadonlySet<string> = new Set([
  'id',
  'creadoEn',
  'actualizadoEn',
  'uidFirebase',
  'ultimoAccesoEn',
]);

const iguales = (a: unknown, b: unknown) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

/** Campos que cambiaron entre `antes` y `despues` (ignora los que `despues` no trae). */
export function diferenciarCampos(
  campos: string[],
  antes: Record<string, unknown>,
  despues: Record<string, unknown>,
): CambiosCampos {
  const cambios: CambiosCampos = {};
  for (const campo of campos) {
    if (CAMPOS_IGNORADOS.has(campo) || despues[campo] === undefined) continue;
    if (!iguales(antes[campo], despues[campo])) {
      cambios[campo] = { desde: antes[campo] ?? null, hasta: despues[campo] ?? null };
    }
  }
  return cambios;
}

/** Valores de una entidad recién creada (`desde` null) o eliminada (`hasta` null). */
export function instantaneaCampos(
  campos: string[],
  valores: Record<string, unknown>,
  accion: 'crear' | 'eliminar',
): CambiosCampos {
  const cambios: CambiosCampos = {};
  for (const campo of campos) {
    const valor = valores[campo];
    if (CAMPOS_IGNORADOS.has(campo) || valor === undefined) continue;
    cambios[campo] = accion === 'crear' ? { desde: null, hasta: valor } : { desde: valor, hasta: null };
  }
  return cambios;
}
