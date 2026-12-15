import type { Express } from 'express';
import swaggerJsdoc from 'swagger-jsdoc';
import swaggerUi from 'swagger-ui-express';

/** Monta Swagger UI en `/api/docs` y el JSON en `/api/docs-json` (misma ruta que Nest). */
export function montarDocs(app: Express): void {
  const spec = swaggerJsdoc({
    definition: {
      openapi: '3.0.3',
      info: {
        title: 'SIGET API',
        description: 'API REST del Sistema de Gestión de Tesis',
        version: '1.0',
      },
      servers: [{ url: '/api' }],
      components: {
        securitySchemes: {
          bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' },
        },
      },
    },
    apis: ['./src/modules/**/*.controller.ts', './dist/modules/**/*.controller.js'],
  });

  app.get('/api/docs-json', (_req, res) => {
    res.json(spec);
  });
  app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(spec));
}
