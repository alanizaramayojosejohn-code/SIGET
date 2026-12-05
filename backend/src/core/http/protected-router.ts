import { Router } from 'express';
import { withAuditContext } from '../audit/audit-context.middleware.js';
import { authenticate, type AuthenticateDeps, type AuthenticateOptions } from '../auth/authenticate.js';

/** Router con autenticación y contexto de auditoría aplicados a todas sus rutas. */
export function protectedRouter(dependencias: AuthenticateDeps, opciones: AuthenticateOptions = {}): Router {
  const router = Router();
  router.use(authenticate(dependencias, opciones));
  router.use(withAuditContext);
  return router;
}
