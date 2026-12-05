import type { RequestHandler } from 'express';
import { auditContext } from '../../audit/audit-context.js';

/**
 * Abre el contexto de auditoría con el usuario autenticado (equivale al
 * interceptor). Debe ir después de `authenticate` y antes del controlador.
 */
export const withAuditContext: RequestHandler = (req, _res, next) => {
  auditContext.run({ actorId: req.user?.id ?? null }, () => next());
};
