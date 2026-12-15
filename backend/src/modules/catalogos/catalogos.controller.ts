import { Router } from 'express';
import type { AuthenticateDeps } from '../../core/auth/authenticate.js';
import { authorize } from '../../core/auth/authorize.js';
import { protectedRouter } from '../../core/http/protected-router.js';
import { uuidParam } from '../../core/http/uuid-param.js';
import { validateBody, validateQuery } from '../../core/http/validate.js';
import {
  ActualizarLineaDto,
  ActualizarPeriodoDto,
  ConsultaLineas,
  CrearLineaDto,
  CrearPeriodoDto,
} from './dto/catalogo.dto.js';
import type { CatalogosService } from './catalogos.service.js';

/** Endpoints de catálogos (`/api/catalogs`). */
export class CatalogosController {
  readonly router: Router;

  constructor(private readonly servicio: CatalogosService, deps: AuthenticateDeps) {
    const router = protectedRouter(deps);

    router.get('/careers', async (_req, res) => {
      res.json(await this.servicio.listarCarreras());
    });

    router.get('/lines', validateQuery(ConsultaLineas), async (req, res) => {
      res.json(await this.servicio.listarLineas(req.validatedQuery as ConsultaLineas));
    });

    router.post('/lines', authorize('administrador'), validateBody(CrearLineaDto), async (req, res) => {
      res.status(201).json(await this.servicio.crearLinea(req.body as CrearLineaDto));
    });

    router.patch(
      '/lines/:id',
      authorize('administrador'),
      uuidParam('id'),
      validateBody(ActualizarLineaDto),
      async (req, res) => {
        res.json(await this.servicio.actualizarLinea(String(req.params.id), req.body as ActualizarLineaDto));
      },
    );

    router.delete('/lines/:id', authorize('administrador'), uuidParam('id'), async (req, res) => {
      await this.servicio.eliminarLinea(String(req.params.id));
      res.status(204).end();
    });

    router.get('/periods', async (_req, res) => {
      res.json(await this.servicio.listarPeriodos());
    });

    router.post('/periods', authorize('administrador'), validateBody(CrearPeriodoDto), async (req, res) => {
      res.status(201).json(await this.servicio.crearPeriodo(req.body as CrearPeriodoDto));
    });

    router.patch(
      '/periods/:id',
      authorize('administrador'),
      uuidParam('id'),
      validateBody(ActualizarPeriodoDto),
      async (req, res) => {
        res.json(await this.servicio.actualizarPeriodo(String(req.params.id), req.body as ActualizarPeriodoDto));
      },
    );

    this.router = router;
  }
}
