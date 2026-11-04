import { validateEnv } from './env.validation.js';

describe('validateEnv', () => {
  it('aplica valores por defecto', () => {
    expect(validateEnv({})).toMatchObject({
      PORT: 3000,
      NODE_ENV: 'development',
      FRONTEND_URL: 'http://localhost:5173',
      DATABASE_URL: 'postgres://siget:siget@localhost:5432/siget',
      DATABASE_SSL: false,
      INSTITUTIONAL_EMAIL_DOMAIN: 'siget.edu.pe',
    });
  });

  it('usa la base de pruebas cuando NODE_ENV=test', () => {
    expect(validateEnv({ NODE_ENV: 'test' }).DATABASE_URL).toContain('/siget_test');
  });

  it('normaliza el dominio institucional y el admin inicial', () => {
    const env = validateEnv({ INSTITUTIONAL_EMAIL_DOMAIN: '@UNA.edu.pe', BOOTSTRAP_ADMIN_EMAIL: 'Admin@UNA.edu.pe' });
    expect(env.INSTITUTIONAL_EMAIL_DOMAIN).toBe('una.edu.pe');
    expect(env.BOOTSTRAP_ADMIN_EMAIL).toBe('admin@una.edu.pe');
  });

  it('rechaza un puerto inválido', () => {
    expect(() => validateEnv({ PORT: 'abc' })).toThrow('PORT inválido');
  });

  it('rechaza un NODE_ENV desconocido', () => {
    expect(() => validateEnv({ NODE_ENV: 'staging' })).toThrow('NODE_ENV inválido');
  });
});
