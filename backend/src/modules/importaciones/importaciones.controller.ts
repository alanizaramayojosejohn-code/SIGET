import { Router } from 'express';
import type { DependenciasAutenticacion } from '../../core/autenticacion/autenticar.js';
import { autorizar } from '../../core/autenticacion/autorizar.js';
import { routerProtegido } from '../../core/http/router-protegido.js';
import { validarCuerpo } from '../../core/http/validar.js';
import { ImportarEstudiantesDto } from './dto/importar-estudiantes.dto.js';
import type { ImportacionesService } from './importaciones.service.js';

/** Endpoints de importación (`/api/importaciones`). */
export class ImportacionesController {
  readonly router: Router;

  constructor(private readonly importaciones: ImportacionesService, dependencias: DependenciasAutenticacion) {
    const router = routerProtegido(dependencias);

    // Equivale a `@HttpCode(200)`: la respuesta es 200, no el 201 por defecto de POST.
    router.post(
      '/estudiantes',
      autorizar('administrador'),
      validarCuerpo(ImportarEstudiantesDto),
      async (req, res) => {
        res.json(await this.importaciones.importarEstudiantes(req.body as ImportarEstudiantesDto));
      },
    );

    this.router = router;
  }
}
