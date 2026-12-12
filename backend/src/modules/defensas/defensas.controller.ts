import { Router } from 'express';
import type { AuthenticateDeps } from '../../core/auth/authenticate.js';
import { authorize } from '../../core/auth/authorize.js';
import { protectedRouter } from '../../core/http/protected-router.js';
import { uuidParam } from '../../core/http/uuid-param.js';
import { validateBody, validateQuery } from '../../core/http/validate.js';
import type { User } from '../usuarios/usuario.entity.js';
import type { DefensasService } from './defensas.service.js';
import {
  ActualizarDefensaDto,
  CrearDefensaDto,
  ListarDefensasDto,
  NotaDefensaDto,
} from './dto/defensa.dto.js';

/** Endpoints de defensas (`/api/defenses`). */
export class DefensasController {
  readonly router: Router;

  constructor(private readonly defensas: DefensasService, deps: AuthenticateDeps) {
    const router = protectedRouter(deps);

    router.get('/', validateQuery(ListarDefensasDto), async (req, res) => {
      res.json(await this.defensas.listar(req.user as User, req.validatedQuery as ListarDefensasDto));
    });

    router.get('/:id', uuidParam('id'), async (req, res) => {
      res.json(await this.defensas.obtener(req.user as User, String(req.params.id)));
    });

    router.post('/', authorize('administrador'), validateBody(CrearDefensaDto), async (req, res) => {
      res.status(201).json(await this.defensas.programar(req.user as User, req.body as CrearDefensaDto));
    });

    router.patch(
      '/:id',
      authorize('administrador'),
      uuidParam('id'),
      validateBody(ActualizarDefensaDto),
      async (req, res) => {
        res.json(
          await this.defensas.actualizar(
            req.user as User,
            String(req.params.id),
            req.body as ActualizarDefensaDto,
          ),
        );
      },
    );

    router.delete('/:id', authorize('administrador'), uuidParam('id'), async (req, res) => {
      await this.defensas.eliminar(String(req.params.id));
      res.status(204).end();
    });

    router.post(
      '/:id/hold',
      authorize('administrador', 'jurado', 'docente'),
      uuidParam('id'),
      async (req, res) => {
        res.json(await this.defensas.realizar(req.user as User, String(req.params.id)));
      },
    );

    router.put(
      '/:id/score',
      authorize('jurado', 'docente'),
      uuidParam('id'),
      validateBody(NotaDefensaDto),
      async (req, res) => {
        res.json(
          await this.defensas.calificar(req.user as User, String(req.params.id), req.body as NotaDefensaDto),
        );
      },
    );

    router.post(
      '/:id/close',
      authorize('administrador', 'jurado', 'docente'),
      uuidParam('id'),
      async (req, res) => {
        res.json(await this.defensas.cerrar(req.user as User, String(req.params.id)));
      },
    );

    this.router = router;
  }
}
