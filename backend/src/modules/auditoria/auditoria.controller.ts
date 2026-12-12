import { Router } from 'express';
import type { AuthenticateDeps } from '../../core/auth/authenticate.js';
import { authorize } from '../../core/auth/authorize.js';
import { protectedRouter } from '../../core/http/protected-router.js';
import { uuidParam } from '../../core/http/uuid-param.js';
import { validateQuery } from '../../core/http/validate.js';
import type { User } from '../usuarios/usuario.entity.js';
import type { AuditoriaService } from './auditoria.service.js';
import { ConsultaAuditoria, ConsultaHistorialTesis } from './dto/auditoria.dto.js';

/** Endpoints de historial (`/api/theses/:id/history` y `/api/audit`). */
export class AuditoriaController {
  /** Router del historial global, montado en `/api/audit`. */
  readonly router: Router;
  /** Router del historial de una tesis, montado en `/api/theses`. */
  readonly routerTesis: Router;

  constructor(private readonly auditoria: AuditoriaService, deps: AuthenticateDeps) {
    const historialTesis = protectedRouter(deps);
    historialTesis.get('/:id/history', uuidParam('id'), validateQuery(ConsultaHistorialTesis), async (req, res) => {
      res.json(
        await this.auditoria.paraTesis(
          req.user as User,
          String(req.params.id),
          req.validatedQuery as ConsultaHistorialTesis,
        ),
      );
    });
    this.routerTesis = historialTesis;

    const global = protectedRouter(deps);
    global.get('/', authorize('administrador'), validateQuery(ConsultaAuditoria), async (req, res) => {
      res.json(await this.auditoria.listar(req.validatedQuery as ConsultaAuditoria));
    });
    this.router = global;
  }
}
