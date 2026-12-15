import { Router } from 'express';
import type { DataSource } from 'typeorm';
import { ErrorServicioNoDisponible } from '../../core/http/errores.js';

/** Estado del servicio y de la base de datos (`GET /api/salud`, público). */
export class SaludController {
  readonly router = Router();

  constructor(private readonly db: DataSource) {
    this.router.get('/', async (_req, res) => {
      try {
        await this.db.query('SELECT 1');
      } catch {
        throw new ErrorServicioNoDisponible({ estado: 'error', baseDatos: 'caida' });
      }
      res.json({
        estado: 'ok',
        servicio: 'siget-api',
        baseDatos: 'activa',
        tiempoActivoSegundos: Math.round(process.uptime()),
        fechaHora: new Date().toISOString(),
      });
    });
  }
}
