import { Router } from 'express';
import type { AuthenticateDeps } from '../../core/auth/authenticate.js';
import { authorize } from '../../core/auth/authorize.js';
import { protectedRouter } from '../../core/http/protected-router.js';
import { uuidParam } from '../../core/http/uuid-param.js';
import { validateBody, validateQuery } from '../../core/http/validate.js';
import { uploadSingle } from '../../core/uploads/multer.js';
import type { User } from '../usuarios/usuario.entity.js';
import type { AsignacionesService } from './asignaciones.service.js';
import { ActualizarAsignacionDto, ConsultaPagina, CrearAsignacionDto } from './dto/asignacion.dto.js';

/** Endpoints de entregas (`/api/assignments`, docente y administrador). */
export class AsignacionesController {
  readonly router: Router;

  constructor(private readonly asignaciones: AsignacionesService, deps: AuthenticateDeps) {
    const router = protectedRouter(deps);
    const subirArchivo = uploadSingle(deps.config);
    router.use(authorize('docente', 'administrador'));

    router.post('/', validateBody(CrearAsignacionDto), async (req, res) => {
      res.status(201).json(await this.asignaciones.crear(req.user as User, req.body as CrearAsignacionDto));
    });

    router.get('/', validateQuery(ConsultaPagina), async (req, res) => {
      res.json(await this.asignaciones.listar(req.user as User, req.validatedQuery as ConsultaPagina));
    });

    router.get('/:id', uuidParam('id'), async (req, res) => {
      res.json(await this.asignaciones.obtener(req.user as User, String(req.params.id)));
    });

    router.patch('/:id', uuidParam('id'), validateBody(ActualizarAsignacionDto), async (req, res) => {
      res.json(
        await this.asignaciones.actualizar(
          req.user as User,
          String(req.params.id),
          req.body as ActualizarAsignacionDto,
        ),
      );
    });

    router.post('/:id/materials', uuidParam('id'), subirArchivo, async (req, res) => {
      res
        .status(201)
        .json(await this.asignaciones.agregarMaterial(req.user as User, String(req.params.id), req.file));
    });

    router.delete('/:id/materials/:materialId', uuidParam('id', 'materialId'), async (req, res) => {
      await this.asignaciones.quitarMaterial(
        req.user as User,
        String(req.params.id),
        String(req.params.materialId),
      );
      res.status(204).end();
    });

    router.delete('/:id', uuidParam('id'), async (req, res) => {
      await this.asignaciones.eliminar(req.user as User, String(req.params.id));
      res.status(204).end();
    });

    this.router = router;
  }
}
