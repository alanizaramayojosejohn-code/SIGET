const STATUS_TEXT: Record<number, string> = {
  400: 'Bad Request',
  401: 'Unauthorized',
  403: 'Forbidden',
  404: 'Not Found',
  409: 'Conflict',
  413: 'Payload Too Large',
  500: 'Internal Server Error',
  503: 'Service Unavailable',
};

export type ErrorBody = Record<string, unknown>;

function statusText(status: number): string {
  return STATUS_TEXT[status] ?? 'Error';
}

function standardBody(status: number, message: string | string[]): ErrorBody {
  return { statusCode: status, message, error: statusText(status) };
}

function messageFrom(body: unknown, status: number): string {
  if (typeof body === 'string') return body;
  if (Array.isArray(body)) return String(body[0] ?? statusText(status));
  if (body && typeof body === 'object' && 'message' in body) {
    const message = (body as { message?: unknown }).message;
    if (typeof message === 'string') return message;
  }
  return statusText(status);
}

/**
 * Error de la capa HTTP. `body` se envía tal cual al cliente: una cadena se
 * convierte en `{ statusCode, message, error }` y un objeto se respeta (así se
 * conserva `code: 'PASSWORD_CHANGE_REQUIRED'`).
 */
export class AppError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(status: number, body: unknown) {
    super(messageFrom(body, status));
    this.name = 'AppError';
    this.status = status;
    this.body = body;
  }
}

export class BadRequestError extends AppError {
  constructor(message: string | string[]) {
    super(400, standardBody(400, message));
  }
}

export class UnauthorizedError extends AppError {
  constructor(message: string | string[]) {
    super(401, standardBody(401, message));
  }
}

export class ForbiddenError extends AppError {
  constructor(body: string | ErrorBody) {
    super(403, typeof body === 'string' ? standardBody(403, body) : body);
  }
}

export class NotFoundError extends AppError {
  constructor(message: string) {
    super(404, standardBody(404, message));
  }
}

export class ConflictError extends AppError {
  constructor(message: string) {
    super(409, standardBody(409, message));
  }
}

export class PayloadTooLargeError extends AppError {
  constructor(message: string) {
    super(413, standardBody(413, message));
  }
}

export class ServiceUnavailableError extends AppError {
  constructor(body: string | ErrorBody = statusText(503)) {
    super(503, typeof body === 'string' ? standardBody(503, body) : body);
  }
}
