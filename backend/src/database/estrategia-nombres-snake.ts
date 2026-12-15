import { DefaultNamingStrategy } from 'typeorm';

const snake = (texto: string) => texto.replace(/([a-z0-9])([A-Z])/g, '$1_$2').toLowerCase();

/** Columnas en snake_case (`createdAt` → `created_at`), como es convención en PostgreSQL. */
export class EstrategiaNombresSnake extends DefaultNamingStrategy {
  override columnName(propertyName: string, customName: string | undefined, prefixes: string[]) {
    return snake([...prefixes, customName ?? propertyName].join('_'));
  }
}
