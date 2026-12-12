import { Router } from 'express';
import type { AuthenticateDeps } from '../../core/auth/authenticate.js';
import { protectedRouter } from '../../core/http/protected-router.js';
import { uuidParam } from '../../core/http/uuid-param.js';
import { validateQuery } from '../../core/http/validate.js';
import { ListarNotificacionesDto } from './dto/listar-notificaciones.dto.js';
import type { User } from '../usuarios/usuario.entity.js';
import type { NotificacionesService } from './notificaciones.service.js';

/** Endpoints de notificaciones (`/api/notifications`). */
export class NotificacionesController {
  readonly router: Router;

  constructor(private readonly servicio: NotificacionesService, deps: AuthenticateDeps) {
    const router = protectedRouter(deps);

    router.get('/', validateQuery(ListarNotificacionesDto), async (req, res) => {
      res.json(await this.servicio.listar(req.user as User, req.validatedQuery as ListarNotificacionesDto));
    });

    router.post('/read-all', async (req, res) => {
      res.json(await this.servicio.marcarTodasLeidas(req.user as User));
    });

    router.post('/:id/read', uuidParam('id'), async (req, res) => {
      res.json(await this.servicio.marcarLeida(req.user as User, String(req.params.id)));
    });

    this.router = router;
  }
}
