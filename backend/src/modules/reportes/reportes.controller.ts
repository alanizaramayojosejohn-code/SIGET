import type { NextFunction, Response } from 'express';
import { Router } from 'express';
import type { AuthenticateDeps } from '../../core/auth/authenticate.js';
import { authorize } from '../../core/auth/authorize.js';
import { protectedRouter } from '../../core/http/protected-router.js';
import { uuidParam } from '../../core/http/uuid-param.js';
import { validateBody } from '../../core/http/validate.js';
import { uploadSingle } from '../../core/uploads/multer.js';
import type { User } from '../usuarios/usuario.entity.js';
import { SubirInformeDto } from './dto/subir-informe.dto.js';
import type { ArchivoDescarga, ReportesService } from './reportes.service.js';

/** Endpoints del informe final (`/api/theses/:id/report`). */
export class ReportesController {
  readonly router: Router;

  constructor(private readonly reportes: ReportesService, deps: AuthenticateDeps) {
    const router = protectedRouter(deps);
    const subirArchivo = uploadSingle(deps.config);

    router.get('/:id/report', uuidParam('id'), async (req, res) => {
      res.json(await this.reportes.listar(req.user as User, String(req.params.id)));
    });

    router.post(
      '/:id/report',
      authorize('universitario'),
      uuidParam('id'),
      subirArchivo,
      validateBody(SubirInformeDto),
      async (req, res) => {
        res.status(201).json(
          await this.reportes.subir(
            req.user as User,
            String(req.params.id),
            req.file,
            (req.body as SubirInformeDto).comment,
          ),
        );
      },
    );

    router.get('/:id/report/:reportId/file', uuidParam('id', 'reportId'), async (req, res, next) => {
      const archivo = await this.reportes.descargar(
        req.user as User,
        String(req.params.id),
        String(req.params.reportId),
      );
      enviarArchivo(res, next, archivo);
    });

    this.router = router;
  }
}

function enviarArchivo(res: Response, next: NextFunction, archivo: ArchivoDescarga) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Content-Type', archivo.tipoMime);
  res.setHeader('Content-Disposition', `${archivo.disposicion}; filename*=UTF-8''${archivo.nombre}`);
  archivo.contenido.on('error', next);
  archivo.contenido.pipe(res);
}
