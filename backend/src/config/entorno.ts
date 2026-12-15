import { validarEntorno, type Entorno } from './validacion-entorno.js';

export interface ConfigApp extends Entorno {
  isProduction: boolean;
  corsOrigins: string[];
}

/** Carga y normaliza la configuración una sola vez, reutilizando `validateEnv`. */
export function cargarConfig(env: NodeJS.ProcessEnv = process.env): ConfigApp {
  const parsed = validarEntorno(env);
  return {
    ...parsed,
    isProduction: parsed.NODE_ENV === 'production',
    corsOrigins: parsed.FRONTEND_URL.split(',')
      .map((origin) => origin.trim())
      .filter(Boolean),
  };
}
