import { Router } from 'express';
import { conContextoAuditoria } from '../auditoria/contexto-auditoria.middleware.js';
import { autenticar, type DependenciasAutenticacion, type OpcionesAutenticacion } from '../autenticacion/autenticar.js';

/** Router con autenticación y contexto de auditoría aplicados a todas sus rutas. */
export function routerProtegido(dependencias: DependenciasAutenticacion, opciones: OpcionesAutenticacion = {}): Router {
  const router = Router();
  router.use(autenticar(dependencias, opciones));
  router.use(conContextoAuditoria);
  return router;
}
