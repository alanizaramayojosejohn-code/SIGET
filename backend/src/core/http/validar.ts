import { plainToInstance } from 'class-transformer';
import { validate, type ValidationError, type ValidatorOptions } from 'class-validator';
import type { RequestHandler } from 'express';
import { ErrorSolicitudInvalida } from './errores.js';

const OPCIONES_VALIDACION: ValidatorOptions = {
  whitelist: true,
  forbidNonWhitelisted: true,
  validationError: { target: false, value: false },
};

/**
 * Traduce el mensaje por defecto de class-validator (en inglés). Los mensajes que un DTO define a
 * propósito (`{ message: '...' }`) ya vienen en español y se dejan tal cual.
 */
function traducir(clave: string, mensaje: string, propiedad: string): string {
  const numeros = mensaje.match(/-?\d+(\.\d+)?/g) ?? [];
  switch (clave) {
    case 'whitelistValidation':
      return `${propiedad} no es un campo permitido`;
    case 'isString':
      return `${propiedad} debe ser texto`;
    case 'isNotEmpty':
      return `${propiedad} no puede estar vacío`;
    case 'maxLength':
      return `${propiedad} no puede superar los ${numeros[0]} caracteres`;
    case 'minLength':
      return `${propiedad} debe tener al menos ${numeros[0]} caracteres`;
    case 'length':
      return numeros.length > 1
        ? `${propiedad} debe tener entre ${numeros[0]} y ${numeros[1]} caracteres`
        : `${propiedad} debe tener ${/shorter/.test(mensaje) ? 'como máximo' : 'al menos'} ${numeros[0]} caracteres`;
    case 'isIn':
      return `${propiedad} debe ser uno de: ${mensaje.split(': ')[1] ?? ''}`.trim();
    case 'isUuid':
      return `${propiedad} debe ser un UUID válido`;
    case 'min':
      return `${propiedad} no puede ser menor que ${numeros[0]}`;
    case 'max':
      return `${propiedad} no puede ser mayor que ${numeros[0]}`;
    case 'isInt':
      return `${propiedad} debe ser un número entero`;
    case 'isNumber':
      return `${propiedad} debe ser un número`;
    case 'isBoolean':
      return `${propiedad} debe ser verdadero o falso`;
    case 'isArray':
      return `${propiedad} debe ser una lista`;
    case 'arrayMaxSize':
      return `${propiedad} no puede tener más de ${numeros[0]} elementos`;
    case 'arrayMinSize':
      return `${propiedad} debe tener al menos ${numeros[0]} elementos`;
    case 'arrayUnique':
      return `${propiedad} no puede tener elementos repetidos`;
    case 'isEmail':
      return `${propiedad} debe ser un correo válido`;
    case 'isIso8601':
      return `${propiedad} debe ser una fecha válida (ISO 8601)`;
    case 'isDateString':
      return `${propiedad} debe ser una fecha válida`;
    default:
      return mensaje;
  }
}

/** Aplana los errores de class-validator a una lista de mensajes en español. */
function aplanar(errores: ValidationError[], prefijo = ''): string[] {
  const mensajes: string[] = [];
  for (const error of errores) {
    const propiedad = `${prefijo}${error.property}`;
    for (const [clave, mensaje] of Object.entries(error.constraints ?? {})) {
      mensajes.push(traducirSiEsDefecto(clave, mensaje, propiedad));
    }
    if (error.children?.length) mensajes.push(...aplanar(error.children, `${propiedad}.`));
  }
  return mensajes;
}

/** Un mensaje escrito en español en el DTO se respeta; los de class-validator se traducen. */
function traducirSiEsDefecto(clave: string, mensaje: string, propiedad: string): string {
  const esDefecto = /\b(must|should|be|not)\b/.test(mensaje) && !/[áéíóúñ¿¡]/i.test(mensaje);
  return esDefecto ? traducir(clave, mensaje, propiedad) : mensaje;
}

async function interpretar<T extends object>(clase: new () => T, valor: unknown): Promise<T> {
  const instancia = plainToInstance(clase, valor ?? {});
  const errores = await validate(instancia as object, OPCIONES_VALIDACION);
  if (errores.length) throw new ErrorSolicitudInvalida(aplanar(errores));
  return instancia;
}

/** Valida `req.body` y lo reemplaza por la instancia transformada. */
export function validarCuerpo<T extends object>(clase: new () => T): RequestHandler {
  return (req, _res, next) => {
    interpretar(clase, req.body)
      .then((instancia) => {
        req.body = instancia;
        next();
      })
      .catch(next);
  };
}

/** Valida la query y la deja en `req.consultaValidada` (en Express 5 `req.query` es de solo lectura). */
export function validarConsulta<T extends object>(clase: new () => T): RequestHandler {
  return (req, _res, next) => {
    interpretar(clase, req.query)
      .then((instancia) => {
        req.consultaValidada = instancia;
        next();
      })
      .catch(next);
  };
}
