const TEXTO_ESTADO: Record<number, string> = {
  400: 'Solicitud inválida',
  401: 'No autenticado',
  403: 'Prohibido',
  404: 'No encontrado',
  409: 'Conflicto',
  413: 'Carga demasiado grande',
  500: 'Error interno del servidor',
  503: 'Servicio no disponible',
};

/** Forma de toda respuesta de error de la API. `codigo` es opcional y lo usa el cliente para reaccionar. */
export type CuerpoError = Record<string, unknown>;

function textoEstado(codigoEstado: number): string {
  return TEXTO_ESTADO[codigoEstado] ?? 'Error';
}

/** `{ codigoEstado, mensaje, error }` y, si hace falta, un `codigo` estable que el cliente pueda comparar. */
export function cuerpoEstandar(codigoEstado: number, mensaje: string | string[], codigo?: string): CuerpoError {
  return { codigoEstado, mensaje, error: textoEstado(codigoEstado), ...(codigo ? { codigo } : {}) };
}

function mensajeDe(cuerpo: unknown, codigoEstado: number): string {
  if (typeof cuerpo === 'string') return cuerpo;
  if (Array.isArray(cuerpo)) return String(cuerpo[0] ?? textoEstado(codigoEstado));
  if (cuerpo && typeof cuerpo === 'object' && 'mensaje' in cuerpo) {
    const mensaje = (cuerpo as { mensaje?: unknown }).mensaje;
    if (typeof mensaje === 'string') return mensaje;
    if (Array.isArray(mensaje)) return String(mensaje[0] ?? textoEstado(codigoEstado));
  }
  return textoEstado(codigoEstado);
}

/**
 * Error de la capa HTTP. `cuerpo` se envía tal cual al cliente: lo normal es
 * `{ codigoEstado, mensaje, error }`; un objeto distinto se respeta (p. ej. el estado de salud).
 */
export class ErrorApp extends Error {
  readonly estado: number;
  readonly cuerpo: unknown;

  constructor(estado: number, cuerpo: unknown) {
    super(mensajeDe(cuerpo, estado));
    this.name = 'ErrorApp';
    this.estado = estado;
    this.cuerpo = cuerpo;
  }
}

export class ErrorSolicitudInvalida extends ErrorApp {
  constructor(mensaje: string | string[]) {
    super(400, cuerpoEstandar(400, mensaje));
  }
}

export class ErrorNoAutenticado extends ErrorApp {
  constructor(mensaje: string | string[]) {
    super(401, cuerpoEstandar(401, mensaje));
  }
}

export class ErrorProhibido extends ErrorApp {
  constructor(mensaje: string, codigo?: string) {
    super(403, cuerpoEstandar(403, mensaje, codigo));
  }
}

export class ErrorNoEncontrado extends ErrorApp {
  constructor(mensaje: string) {
    super(404, cuerpoEstandar(404, mensaje));
  }
}

export class ErrorConflicto extends ErrorApp {
  constructor(mensaje: string) {
    super(409, cuerpoEstandar(409, mensaje));
  }
}

export class ErrorCargaExcedida extends ErrorApp {
  constructor(mensaje: string) {
    super(413, cuerpoEstandar(413, mensaje));
  }
}

export class ErrorServicioNoDisponible extends ErrorApp {
  constructor(cuerpo: string | CuerpoError = textoEstado(503)) {
    super(503, typeof cuerpo === 'string' ? cuerpoEstandar(503, cuerpo) : cuerpo);
  }
}
