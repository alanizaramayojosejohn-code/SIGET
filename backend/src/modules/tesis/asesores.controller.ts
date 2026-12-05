import { Router } from 'express';
import type { AuthenticateDeps } from '../../core/auth/authenticate.js';
import { authorize } from '../../core/auth/authorize.js';
import { protectedRouter } from '../../core/http/protected-router.js';
import type { TesisService } from './tesis.service.js';

/** Endpoints de designaciones (`/api/advisors`). */
export class AsesoresController {
  readonly router: Router;

  constructor(private readonly tesis: TesisService, deps: AuthenticateDeps) {
    const router = protectedRouter(deps);

    router.get('/load', authorize('administrador'), async (_req, res) => {
      res.json(await this.tesis.cargaAsesores());
    });

    this.router = router;
  }
}
