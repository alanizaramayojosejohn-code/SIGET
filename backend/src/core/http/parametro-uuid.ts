import type { RequestHandler } from 'express';
import { ErrorSolicitudInvalida } from './errores.js';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Responde 400 si alguno de los parámetros de ruta indicados no es un UUID. */
export function parametroUuid(...nombres: string[]): RequestHandler {
  return (req, _res, next) => {
    for (const nombre of nombres) {
      if (!UUID.test(String(req.params[nombre] ?? ''))) {
        next(new ErrorSolicitudInvalida(`${nombre} debe ser un UUID válido`));
        return;
      }
    }
    next();
  };
}
