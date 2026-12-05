import { Router } from 'express';
import type { AuthenticateDeps } from '../../core/auth/authenticate.js';
import { authorize } from '../../core/auth/authorize.js';
import { protectedRouter } from '../../core/http/protected-router.js';
import { uuidParam } from '../../core/http/uuid-param.js';
import { validateBody } from '../../core/http/validate.js';
import { MAX_SCORE, PASSING_SCORE, RUBRIC } from '../../evaluations/rubric.js';
import type { User } from '../../users/user.entity.js';
import { AgregarObservacionDto, DictamenDto, PuntuarDto } from './dto/evaluacion.dto.js';
import type { EvaluacionesService } from './evaluaciones.service.js';

/** Endpoints de evaluación del jurado (`/api/rubric`, `/api/evaluations`, `/api/theses/:id/evaluation*`). */
export class EvaluacionesController {
  /** `GET /api/rubric`. */
  readonly routerRubrica: Router;
  /** `GET /api/evaluations/mine`. */
  readonly routerEvaluaciones: Router;
  /** Rutas de evaluación colgadas de una tesis, montadas en `/api/theses`. */
  readonly routerTesis: Router;

  constructor(private readonly evaluaciones: EvaluacionesService, deps: AuthenticateDeps) {
    const rubrica = protectedRouter(deps);
    rubrica.get('/', (_req, res) => {
      res.json({ criteria: RUBRIC, maxScore: MAX_SCORE, passingScore: PASSING_SCORE });
    });
    this.routerRubrica = rubrica;

    const mias = protectedRouter(deps);
    mias.get('/mine', authorize('jurado', 'docente'), async (req, res) => {
      res.json(await this.evaluaciones.listarMias(req.user as User));
    });
    this.routerEvaluaciones = mias;

    const tesis = protectedRouter(deps);
    const jurado = authorize('jurado', 'docente');

    tesis.get('/:id/evaluation', jurado, uuidParam('id'), async (req, res) => {
      res.json(await this.evaluaciones.mia(req.user as User, String(req.params.id)));
    });

    tesis.put('/:id/evaluation/scores', jurado, uuidParam('id'), validateBody(PuntuarDto), async (req, res) => {
      res.json(
        await this.evaluaciones.puntuar(req.user as User, String(req.params.id), req.body as PuntuarDto),
      );
    });

    tesis.post(
      '/:id/evaluation/observations',
      jurado,
      uuidParam('id'),
      validateBody(AgregarObservacionDto),
      async (req, res) => {
        res.status(201).json(
          await this.evaluaciones.agregarObservacion(
            req.user as User,
            String(req.params.id),
            req.body as AgregarObservacionDto,
          ),
        );
      },
    );

    tesis.delete(
      '/:id/evaluation/observations/:observationId',
      jurado,
      uuidParam('id', 'observationId'),
      async (req, res) => {
        res.json(
          await this.evaluaciones.quitarObservacion(
            req.user as User,
            String(req.params.id),
            String(req.params.observationId),
          ),
        );
      },
    );

    tesis.post('/:id/evaluation/verdict', jurado, uuidParam('id'), validateBody(DictamenDto), async (req, res) => {
      res.json(
        await this.evaluaciones.dictaminar(req.user as User, String(req.params.id), req.body as DictamenDto),
      );
    });

    tesis.get('/:id/evaluations', uuidParam('id'), async (req, res) => {
      res.json(await this.evaluaciones.todas(req.user as User, String(req.params.id)));
    });

    this.routerTesis = tesis;
  }
}
