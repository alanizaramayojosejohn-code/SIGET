import { validateEnv, type Env } from './env.validation.js';

export interface AppConfig extends Env {
  isProduction: boolean;
  corsOrigins: string[];
}

/** Carga y normaliza la configuración una sola vez, reutilizando `validateEnv`. */
export function loadConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  const parsed = validateEnv(env);
  return {
    ...parsed,
    isProduction: parsed.NODE_ENV === 'production',
    corsOrigins: parsed.FRONTEND_URL.split(',')
      .map((origin) => origin.trim())
      .filter(Boolean),
  };
}
