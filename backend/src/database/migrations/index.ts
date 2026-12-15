import type { MigrationInterface } from 'typeorm';
import { EsquemaInicial1730000000000 } from './1730000000000-esquema-inicial.js';

/** Migraciones en orden cronológico. */
export const migrations: (new () => MigrationInterface)[] = [EsquemaInicial1730000000000];
