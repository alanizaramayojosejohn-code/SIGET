import type { ErrorRequestHandler, RequestHandler } from 'express';
import { logger } from '../logger.js';
import { AppError, PayloadTooLargeError } from './errors.js';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

/** 404 con el mismo formato que Nest (`Cannot GET /api/...`). */
export const notFound: RequestHandler = (req, res) => {
  res.status(404).json({
    statusCode: 404,
    message: `Cannot ${req.method} ${req.originalUrl}`,
    error: 'Not Found',
  });
};

/** Traduce errores de la app, de Multer y del parser de JSON al contrato de la API. */
export const errorHandler: ErrorRequestHandler = (error, _req, res, next) => {
  if (res.headersSent) {
    next(error);
    return;
  }

  if (error instanceof AppError) {
    res.status(error.status).json(error.body);
    return;
  }

  if (isRecord(error) && error.code === 'LIMIT_FILE_SIZE') {
    const message = typeof error.message === 'string' ? error.message : 'El archivo supera el tamaño máximo permitido';
    const tooLarge = new PayloadTooLargeError(message);
    res.status(tooLarge.status).json(tooLarge.body);
    return;
  }

  if (isRecord(error) && error.type === 'entity.too.large') {
    const tooLarge = new PayloadTooLargeError('request entity too large');
    res.status(tooLarge.status).json(tooLarge.body);
    return;
  }

  if (isRecord(error) && error.type === 'entity.parse.failed') {
    res.status(400).json({ statusCode: 400, message: 'Unexpected token in JSON', error: 'Bad Request' });
    return;
  }

  logger.error({ err: error }, 'Error no controlado');
  res.status(500).json({ statusCode: 500, message: 'Internal server error', error: 'Internal Server Error' });
};
