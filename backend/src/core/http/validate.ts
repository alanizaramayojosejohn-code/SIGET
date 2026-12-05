import { plainToInstance } from 'class-transformer';
import { validate, type ValidationError, type ValidatorOptions } from 'class-validator';
import type { RequestHandler } from 'express';
import { BadRequestError } from './errors.js';

const VALIDATION_OPTIONS: ValidatorOptions = {
  whitelist: true,
  forbidNonWhitelisted: true,
  validationError: { target: false, value: false },
};

/** Aplana los errores de class-validator a la lista de mensajes que usa Nest. */
function flatten(errors: ValidationError[]): string[] {
  const messages: string[] = [];
  for (const error of errors) {
    if (error.constraints) messages.push(...Object.values(error.constraints));
    if (error.children?.length) messages.push(...flatten(error.children));
  }
  return messages;
}

async function parse<T extends object>(cls: new () => T, value: unknown): Promise<T> {
  const instance = plainToInstance(cls, value ?? {});
  const errors = await validate(instance as object, VALIDATION_OPTIONS);
  if (errors.length) throw new BadRequestError(flatten(errors));
  return instance;
}

/** Valida `req.body` y lo reemplaza por la instancia transformada (equivale a `ValidationPipe`). */
export function validateBody<T extends object>(cls: new () => T): RequestHandler {
  return (req, _res, next) => {
    parse(cls, req.body)
      .then((instance) => {
        req.body = instance;
        next();
      })
      .catch(next);
  };
}

/** Valida la query y la deja en `req.validatedQuery` (en Express 5 `req.query` es de solo lectura). */
export function validateQuery<T extends object>(cls: new () => T): RequestHandler {
  return (req, _res, next) => {
    parse(cls, req.query)
      .then((instance) => {
        req.validatedQuery = instance;
        next();
      })
      .catch(next);
  };
}
