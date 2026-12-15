import type { RequestHandler } from 'express';
import { contextoAuditoria } from './contexto-auditoria.js';

/**
 * Abre el contexto de auditoría con el usuario autenticado (equivale al
 * interceptor). Debe ir después de `authenticate` y antes del controlador.
 */
export const conContextoAuditoria: RequestHandler = (req, _res, next) => {
  contextoAuditoria.run({ idActor: req.usuario?.id ?? null }, () => next());
};
