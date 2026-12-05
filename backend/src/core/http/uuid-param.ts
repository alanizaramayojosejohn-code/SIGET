import type { RequestHandler } from 'express';
import { BadRequestError } from './errors.js';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Equivale a `ParseUUIDPipe`: responde 400 si alguno de los parámetros no es un UUID. */
export function uuidParam(...names: string[]): RequestHandler {
  return (req, _res, next) => {
    for (const name of names) {
      if (!UUID.test(String(req.params[name] ?? ''))) {
        next(new BadRequestError('Validation failed (uuid is expected)'));
        return;
      }
    }
    next();
  };
}
