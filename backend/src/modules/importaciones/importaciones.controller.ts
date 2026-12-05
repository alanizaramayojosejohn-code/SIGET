import { Router } from 'express';
import type { AuthenticateDeps } from '../../core/auth/authenticate.js';
import { authorize } from '../../core/auth/authorize.js';
import { protectedRouter } from '../../core/http/protected-router.js';
import { validateBody } from '../../core/http/validate.js';
import { ImportarEstudiantesDto } from './dto/importar-estudiantes.dto.js';
import type { ImportacionesService } from './importaciones.service.js';

/** Endpoints de importación (`/api/imports`). */
export class ImportacionesController {
  readonly router: Router;

  constructor(private readonly importaciones: ImportacionesService, deps: AuthenticateDeps) {
    const router = protectedRouter(deps);

    // Equivale a `@HttpCode(200)`: la respuesta es 200, no el 201 por defecto de POST.
    router.post(
      '/students',
      authorize('administrador'),
      validateBody(ImportarEstudiantesDto),
      async (req, res) => {
        res.json(await this.importaciones.importarEstudiantes(req.body as ImportarEstudiantesDto));
      },
    );

    this.router = router;
  }
}
