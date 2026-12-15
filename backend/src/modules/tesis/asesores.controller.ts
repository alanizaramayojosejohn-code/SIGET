import { Router } from 'express';
import type { DependenciasAutenticacion } from '../../core/autenticacion/autenticar.js';
import { autorizar } from '../../core/autenticacion/autorizar.js';
import { routerProtegido } from '../../core/http/router-protegido.js';
import type { TesisService } from './tesis.service.js';

/** Endpoints de designaciones (`/api/asesores`). */
export class AsesoresController {
  readonly router: Router;

  constructor(private readonly tesis: TesisService, dependencias: DependenciasAutenticacion) {
    const router = routerProtegido(dependencias);

    router.get('/carga', autorizar('administrador'), async (_req, res) => {
      res.json(await this.tesis.cargaAsesores());
    });

    this.router = router;
  }
}
