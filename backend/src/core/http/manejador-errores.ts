import type { ErrorRequestHandler, RequestHandler } from 'express';
import { registrador } from '../registrador.js';
import { cuerpoEstandar, ErrorApp, ErrorCargaExcedida } from './errores.js';

function esRegistro(valor: unknown): valor is Record<string, unknown> {
  return typeof valor === 'object' && valor !== null;
}

/** 404 para una ruta que no existe. */
export const noEncontrado: RequestHandler = (req, res) => {
  res.status(404).json(cuerpoEstandar(404, `No se encontró ${req.method} ${req.originalUrl}`));
};

/** Traduce errores de la app, de Multer y del parser de JSON al contrato de la API. */
export const manejadorErrores: ErrorRequestHandler = (error, _req, res, next) => {
  if (res.headersSent) {
    next(error);
    return;
  }

  if (error instanceof ErrorApp) {
    res.status(error.estado).json(error.cuerpo);
    return;
  }

  if (esRegistro(error) && error.code === 'LIMIT_FILE_SIZE') {
    const demasiadoGrande = new ErrorCargaExcedida('El archivo supera el tamaño máximo permitido');
    res.status(demasiadoGrande.estado).json(demasiadoGrande.cuerpo);
    return;
  }

  if (esRegistro(error) && error.type === 'entity.too.large') {
    const demasiadoGrande = new ErrorCargaExcedida('La petición supera el tamaño máximo permitido');
    res.status(demasiadoGrande.estado).json(demasiadoGrande.cuerpo);
    return;
  }

  if (esRegistro(error) && error.type === 'entity.parse.failed') {
    res.status(400).json(cuerpoEstandar(400, 'El cuerpo de la petición no es un JSON válido'));
    return;
  }

  registrador.error({ err: error }, 'Error no controlado');
  res.status(500).json(cuerpoEstandar(500, 'Error interno del servidor'));
};
