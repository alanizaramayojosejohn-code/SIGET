import { Router } from 'express';
import type { AuthenticateDeps } from '../../core/auth/authenticate.js';
import { protectedRouter } from '../../core/http/protected-router.js';
import { validateBody } from '../../core/http/validate.js';
import type { User } from '../usuarios/usuario.entity.js';
import { AuthService } from './auth.service.js';
import { CambiarPasswordDto } from './dto/cambiar-password.dto.js';

/** Endpoints de autenticación (`/api/auth`). */
export class AuthController {
  readonly router: Router;

  constructor(private readonly servicio: AuthService, deps: AuthenticateDeps) {
    // Las dos rutas funcionan incluso con contraseña provisional pendiente.
    const router = protectedRouter(deps, { permitirPasswordPendiente: true });

    router.get('/me', (req, res) => {
      res.json(this.servicio.perfil(req.user as User));
    });

    router.post('/password', validateBody(CambiarPasswordDto), async (req, res) => {
      await this.servicio.cambiarPassword(req.user as User, (req.body as CambiarPasswordDto).newPassword);
      res.status(204).end();
    });

    this.router = router;
  }
}
