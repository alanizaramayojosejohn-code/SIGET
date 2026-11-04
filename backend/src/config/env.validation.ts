export interface Env {
  PORT: number;
  NODE_ENV: 'development' | 'production' | 'test';
  /** Origen del frontend permitido por CORS (varios separados por coma). */
  FRONTEND_URL: string;
}

const texto = (valor: unknown, porDefecto: string) =>
  typeof valor === 'string' && valor !== '' ? valor : porDefecto;

/** Valida y normaliza las variables de entorno al arrancar; falla con un mensaje claro. */
export function validateEnv(config: Record<string, unknown>): Env {
  const port = Number(texto(config.PORT, '3000'));
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error(`PORT inválido: "${texto(config.PORT, '')}"`);
  }

  const nodeEnv = texto(config.NODE_ENV, 'development');
  if (!['development', 'production', 'test'].includes(nodeEnv)) {
    throw new Error(`NODE_ENV inválido: "${nodeEnv}"`);
  }

  return {
    PORT: port,
    NODE_ENV: nodeEnv as Env['NODE_ENV'],
    FRONTEND_URL: texto(config.FRONTEND_URL, 'http://localhost:5173'),
  };
}
