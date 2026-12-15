import { Router } from 'express';
import type { DependenciasAutenticacion } from '../../core/autenticacion/autenticar.js';
import { routerProtegido } from '../../core/http/router-protegido.js';
import { parametroUuid } from '../../core/http/parametro-uuid.js';
import { validarConsulta } from '../../core/http/validar.js';
import { ListarNotificacionesDto } from './dto/listar-notificaciones.dto.js';
import type { Usuario } from '../usuarios/usuario.entity.js';
import type { NotificacionesService } from './notificaciones.service.js';

/** Endpoints de notificaciones (`/api/notificaciones`). */
export class NotificacionesController {
  readonly router: Router;

  constructor(private readonly servicio: NotificacionesService, dependencias: DependenciasAutenticacion) {
    const router = routerProtegido(dependencias);

    router.get('/', validarConsulta(ListarNotificacionesDto), async (req, res) => {
      res.json(await this.servicio.listar(req.usuario as Usuario, req.consultaValidada as ListarNotificacionesDto));
    });

    router.post('/leer-todas', async (req, res) => {
      res.json(await this.servicio.marcarTodasLeidas(req.usuario as Usuario));
    });

    router.post('/:id/leer', parametroUuid('id'), async (req, res) => {
      res.json(await this.servicio.marcarLeida(req.usuario as Usuario, String(req.params.id)));
    });

    this.router = router;
  }
}
