import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    fileParallelism: false,
    globals: true,
    root: './',
    include: ['**/*.e2e-spec.ts'],
    env: {
      NODE_ENV: 'test',
      // Los tests asumen este dominio: así el .env de desarrollo (p. ej. gmail.com) no los altera.
      INSTITUTIONAL_EMAIL_DOMAIN: 'sistemas.edu.bo',
      // Las subidas de las pruebas van a una carpeta temporal, con un límite chico para probar el 413.
      UPLOADS_DIR: join(tmpdir(), 'siget-e2e-uploads'),
      MAX_UPLOAD_MB: '1',
      // Cupo chico para poder probar el límite de asesoría sin crear decenas de tesis.
      ADVISOR_CAPACITY: '2',
    },
  },
});
