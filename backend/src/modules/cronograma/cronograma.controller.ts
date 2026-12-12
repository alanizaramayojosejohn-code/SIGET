import { Router } from 'express';
import type { AuthenticateDeps } from '../../core/auth/authenticate.js';
import { authorize } from '../../core/auth/authorize.js';
import { protectedRouter } from '../../core/http/protected-router.js';
import { uuidParam } from '../../core/http/uuid-param.js';
import { validateBody, validateQuery } from '../../core/http/validate.js';
import type { User } from '../usuarios/usuario.entity.js';
import { ActualizarEventoDto, ConsultaCronograma, CrearEventoDto } from './dto/evento.dto.js';
import type { CronogramaService } from './cronograma.service.js';

/** Endpoints del cronograma (`/api/schedule`, `/api/events`). */
export class CronogramaController {
  /** Router del cronograma, montado en `/api/schedule`. */
  readonly router: Router;
  /** Router de eventos, montado en `/api/events`. */
  readonly routerEventos: Router;

  constructor(private readonly cronograma: CronogramaService, deps: AuthenticateDeps) {
    const agenda = protectedRouter(deps);
    agenda.get('/', validateQuery(ConsultaCronograma), async (req, res) => {
      res.json(await this.cronograma.cronograma(req.user as User, req.validatedQuery as ConsultaCronograma));
    });
    this.router = agenda;

    const eventos = protectedRouter(deps);
    const gestores = authorize('docente', 'administrador');

    eventos.post('/', gestores, validateBody(CrearEventoDto), async (req, res) => {
      res.status(201).json(await this.cronograma.crear(req.user as User, req.body as CrearEventoDto));
    });

    eventos.patch('/:id', gestores, uuidParam('id'), validateBody(ActualizarEventoDto), async (req, res) => {
      res.json(
        await this.cronograma.actualizar(
          req.user as User,
          String(req.params.id),
          req.body as ActualizarEventoDto,
        ),
      );
    });

    eventos.delete('/:id', gestores, uuidParam('id'), async (req, res) => {
      await this.cronograma.eliminar(req.user as User, String(req.params.id));
      res.status(204).end();
    });

    this.routerEventos = eventos;
  }
}
