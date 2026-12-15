import { AsyncLocalStorage } from 'node:async_hooks';

/** Contexto de la petición en curso: quién actúa, para atribuirle los cambios que se guarden. */
export interface ContextoAuditoria {
  idActor: string | null;
}

export const contextoAuditoria = new AsyncLocalStorage<ContextoAuditoria>();

/** Usuario que ejecuta la operación actual, o `null` si no hay petición (procesos del sistema). */
export const idActorActual = (): string | null => contextoAuditoria.getStore()?.idActor ?? null;
