import { AsyncLocalStorage } from 'node:async_hooks';

/** Contexto de la petición en curso: quién actúa, para atribuirle los cambios que se guarden. */
export interface AuditContext {
  actorId: string | null;
}

export const auditContext = new AsyncLocalStorage<AuditContext>();

/** Usuario que ejecuta la operación actual, o `null` si no hay petición (procesos del sistema). */
export const currentActorId = (): string | null => auditContext.getStore()?.actorId ?? null;
