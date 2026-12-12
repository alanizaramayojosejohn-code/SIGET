import { Router } from 'express';
import type { AuthenticateDeps } from '../../core/auth/authenticate.js';
import { authorize } from '../../core/auth/authorize.js';
import { protectedRouter } from '../../core/http/protected-router.js';
import { uuidParam } from '../../core/http/uuid-param.js';
import { validateBody, validateQuery } from '../../core/http/validate.js';
import type { User } from '../usuarios/usuario.entity.js';
import { ListarObservacionesDto, RevisionDto } from './dto/revision.dto.js';
import type { RevisionesService } from './revisiones.service.js';

/** Revisión de entregas (`/api/tasks/:id/review`) y observaciones (`/api/observations`). */
export class RevisionesController {
  readonly router: Router;
  readonly routerTareas: Router;

  constructor(private readonly revisiones: RevisionesService, deps: AuthenticateDeps) {
    const tareas = protectedRouter(deps);
    tareas.post(
      '/:id/review',
      authorize('docente', 'administrador'),
      uuidParam('id'),
      validateBody(RevisionDto),
      async (req, res) => {
        res.json(await this.revisiones.revisar(req.user as User, String(req.params.id), req.body as RevisionDto));
      },
    );
    this.routerTareas = tareas;

    const observaciones = protectedRouter(deps);
    observaciones.get('/', validateQuery(ListarObservacionesDto), async (req, res) => {
      res.json(
        await this.revisiones.listar(req.user as User, req.validatedQuery as ListarObservacionesDto),
      );
    });
    observaciones.post('/:id/resolve', authorize('universitario'), uuidParam('id'), async (req, res) => {
      res.json(await this.revisiones.levantar(req.user as User, String(req.params.id)));
    });
    this.router = observaciones;
  }
}
