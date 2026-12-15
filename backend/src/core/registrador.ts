import pino from 'pino';

/** Logger único del proceso (sustituye al `Logger` de Nest). */
export const registrador = pino({
  level: process.env.LOG_LEVEL ?? 'info',
  base: undefined,
  timestamp: pino.stdTimeFunctions.isoTime,
});
