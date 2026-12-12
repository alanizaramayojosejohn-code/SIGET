import { Router } from 'express';
import type { AuthenticateDeps } from '../../core/auth/authenticate.js';
import { authorize } from '../../core/auth/authorize.js';
import { protectedRouter } from '../../core/http/protected-router.js';
import { uuidParam } from '../../core/http/uuid-param.js';
import { validateBody, validateQuery } from '../../core/http/validate.js';
import { uploadSingle } from '../../core/uploads/multer.js';
import type { User } from '../usuarios/usuario.entity.js';
import { ConsultaTareas, EnviarTareaDto } from './dto/asignacion.dto.js';
import type { ArchivoDescarga, TareasService } from './tareas.service.js';

/** Endpoints de tareas (`/api/tasks`). */
export class TareasController {
  readonly router: Router;

  constructor(private readonly tareas: TareasService, deps: AuthenticateDeps) {
    const router = protectedRouter(deps);
    const subirArchivo = uploadSingle(deps.config);

    router.get('/', validateQuery(ConsultaTareas), async (req, res) => {
      res.json(await this.tareas.listar(req.user as User, req.validatedQuery as ConsultaTareas));
    });

    router.get('/:id', uuidParam('id'), async (req, res) => {
      res.json(await this.tareas.obtener(req.user as User, String(req.params.id)));
    });

    router.post(
      '/:id/submissions',
      authorize('universitario'),
      uuidParam('id'),
      subirArchivo,
      validateBody(EnviarTareaDto),
      async (req, res) => {
        res.status(201).json(
          await this.tareas.enviar(
            req.user as User,
            String(req.params.id),
            req.file,
            (req.body as EnviarTareaDto).comment,
          ),
        );
      },
    );

    router.get('/:id/materials/:materialId/file', uuidParam('id', 'materialId'), async (req, res, next) => {
      const archivo = await this.tareas.descargarMaterial(
        req.user as User,
        String(req.params.id),
        String(req.params.materialId),
      );
      enviarArchivo(res, next, archivo);
    });

    router.get('/:id/submissions/:submissionId/file', uuidParam('id', 'submissionId'), async (req, res, next) => {
      const archivo = await this.tareas.descargar(
        req.user as User,
        String(req.params.id),
        String(req.params.submissionId),
      );
      enviarArchivo(res, next, archivo);
    });

    this.router = router;
  }
}

function enviarArchivo(
  res: import('express').Response,
  next: import('express').NextFunction,
  archivo: ArchivoDescarga,
) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Content-Type', archivo.tipoMime);
  res.setHeader('Content-Disposition', `${archivo.disposicion}; filename*=UTF-8''${archivo.nombre}`);
  archivo.contenido.on('error', next);
  archivo.contenido.pipe(res);
}
