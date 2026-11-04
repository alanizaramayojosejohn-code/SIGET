import type { MigrationInterface } from 'typeorm';

/** Migraciones en orden cronológico. Se registran aquí de forma explícita (sin globs). */
export const migrations: (new () => MigrationInterface)[] = [];
