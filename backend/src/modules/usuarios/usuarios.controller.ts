import { Router } from 'express';
import type { AuthenticateDeps } from '../../core/auth/authenticate.js';
import { authorize } from '../../core/auth/authorize.js';
import { protectedRouter } from '../../core/http/protected-router.js';
import { uuidParam } from '../../core/http/uuid-param.js';
import { validateBody, validateQuery } from '../../core/http/validate.js';
import { ActualizarUsuarioDto } from './dto/actualizar-usuario.dto.js';
import { CrearUsuarioDto } from './dto/crear-usuario.dto.js';
import { ListarUsuariosDto } from './dto/listar-usuarios.dto.js';
import type { UsuariosService } from './usuarios.service.js';

/** Endpoints de usuarios (`/api/users`, solo administrador). */
export class UsuariosController {
  readonly router: Router;

  constructor(private readonly servicio: UsuariosService, deps: AuthenticateDeps) {
    const router = protectedRouter(deps);
    router.use(authorize('administrador'));

    router.get('/', validateQuery(ListarUsuariosDto), async (req, res) => {
      const consulta = req.validatedQuery as ListarUsuariosDto;
      res.json(await this.servicio.listar(consulta.role));
    });

    router.post('/', validateBody(CrearUsuarioDto), async (req, res) => {
      res.status(201).json(await this.servicio.crear(req.body as CrearUsuarioDto));
    });

    router.get('/:id', uuidParam('id'), async (req, res) => {
      res.json(await this.servicio.obtener(String(req.params.id)));
    });

    router.patch('/:id', uuidParam('id'), validateBody(ActualizarUsuarioDto), async (req, res) => {
      res.json(await this.servicio.actualizar(String(req.params.id), req.body as ActualizarUsuarioDto));
    });

    this.router = router;
  }
}
