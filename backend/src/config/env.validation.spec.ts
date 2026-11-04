import { validateEnv } from './env.validation.js';

describe('validateEnv', () => {
  it('aplica valores por defecto', () => {
    expect(validateEnv({})).toEqual({
      PORT: 3000,
      NODE_ENV: 'development',
      FRONTEND_URL: 'http://localhost:5173',
      DATABASE_URL: 'postgres://siget:siget@localhost:5432/siget',
      DATABASE_SSL: false,
    });
  });

  it('usa la base de pruebas cuando NODE_ENV=test', () => {
    expect(validateEnv({ NODE_ENV: 'test' }).DATABASE_URL).toContain('/siget_test');
  });

  it('rechaza un puerto inválido', () => {
    expect(() => validateEnv({ PORT: 'abc' })).toThrow('PORT inválido');
  });

  it('rechaza un NODE_ENV desconocido', () => {
    expect(() => validateEnv({ NODE_ENV: 'staging' })).toThrow('NODE_ENV inválido');
  });
});
