import { Router } from 'express';
import type { AuthenticateDeps } from '../../core/auth/authenticate.js';
import { authorize } from '../../core/auth/authorize.js';
import { protectedRouter } from '../../core/http/protected-router.js';
import { uuidParam } from '../../core/http/uuid-param.js';
import { validateBody, validateQuery } from '../../core/http/validate.js';
import type { User } from './usuario.entity.js';
import { FijarRolTutorDto } from '../tesis/dto/tesis.dto.js';
import type { TesisService } from '../tesis/tesis.service.js';
import { ActualizarUsuarioDto } from './dto/actualizar-usuario.dto.js';
import { CrearUsuarioDto } from './dto/crear-usuario.dto.js';
import { ListarUsuariosDto } from './dto/listar-usuarios.dto.js';
import type { UsuariosService } from './usuarios.service.js';

/** Endpoints de usuarios (`/api/users`, solo administrador). */
export class UsuariosController {
  readonly router: Router;

  constructor(
    private readonly servicio: UsuariosService,
    private readonly tesis: TesisService,
    deps: AuthenticateDeps,
  ) {
    const router = protectedRouter(deps);

    // Tutores reservados del propio estudiante (aún sin tesis registrada).
    router.get('/me/advisors', authorize('universitario'), async (req, res) => {
      res.json(await this.tesis.tutoresDeEstudiante((req.user as User).id));
    });

    router.use(authorize('administrador'));

    router.get('/', validateQuery(ListarUsuariosDto), async (req, res) => {
      const consulta = req.validatedQuery as ListarUsuariosDto;
      res.json(await this.servicio.listar(consulta.rol));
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

    router.put(
      '/:id/advisors/:tutorId',
      uuidParam('id', 'tutorId'),
      validateBody(FijarRolTutorDto),
      async (req, res) => {
        res.json(
          await this.tesis.asignarTutorAEstudiante(
            String(req.params.id),
            String(req.params.tutorId),
            (req.body as FijarRolTutorDto).role,
          ),
        );
      },
    );

    router.delete('/:id/advisors/:tutorId', uuidParam('id', 'tutorId'), async (req, res) => {
      await this.tesis.quitarTutorAEstudiante(String(req.params.id), String(req.params.tutorId));
      res.status(204).end();
    });

    this.router = router;
  }
}
