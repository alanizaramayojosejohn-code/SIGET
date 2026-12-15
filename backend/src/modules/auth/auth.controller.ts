import { Router } from 'express';
import type { DependenciasAutenticacion } from '../../core/autenticacion/autenticar.js';
import { routerProtegido } from '../../core/http/router-protegido.js';
import { validarCuerpo } from '../../core/http/validar.js';
import type { Usuario } from '../usuarios/usuario.entity.js';
import { AuthService } from './auth.service.js';
import { CambiarPasswordDto } from './dto/cambiar-password.dto.js';

/** Endpoints de autenticación (`/api/auth`). */
export class AuthController {
  readonly router: Router;

  constructor(private readonly servicio: AuthService, dependencias: DependenciasAutenticacion) {
    // Las dos rutas funcionan incluso con contraseña provisional pendiente.
    const router = routerProtegido(dependencias, { permitirPasswordPendiente: true });

    router.get('/yo', (req, res) => {
      res.json(this.servicio.perfil(req.usuario as Usuario));
    });

    router.post('/password', validarCuerpo(CambiarPasswordDto), async (req, res) => {
      await this.servicio.cambiarPassword(req.usuario as Usuario, (req.body as CambiarPasswordDto).passwordNueva);
      res.status(204).end();
    });

    this.router = router;
  }
}
