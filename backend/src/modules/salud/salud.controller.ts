import { Router } from 'express';
import type { DataSource } from 'typeorm';
import { ServiceUnavailableError } from '../../core/http/errors.js';

/** Estado del servicio y de la base de datos (`GET /api/health`, público). */
export class SaludController {
  readonly router = Router();

  constructor(private readonly db: DataSource) {
    this.router.get('/', async (_req, res) => {
      try {
        await this.db.query('SELECT 1');
      } catch {
        throw new ServiceUnavailableError({ status: 'error', database: 'down' });
      }
      res.json({
        status: 'ok',
        service: 'siget-api',
        database: 'up',
        uptime: Math.round(process.uptime()),
        timestamp: new Date().toISOString(),
      });
    });
  }
}
