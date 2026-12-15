import { Router } from 'express';
import type { AuthenticateDeps } from '../../core/auth/authenticate.js';
import { authorize } from '../../core/auth/authorize.js';
import { protectedRouter } from '../../core/http/protected-router.js';
import { uuidParam } from '../../core/http/uuid-param.js';
import { validateBody, validateQuery } from '../../core/http/validate.js';
import type { User } from '../usuarios/usuario.entity.js';
import {
  ActualizarTemaDto,
  ActualizarTesisDto,
  ConsultaTesis,
  CrearTesisDto,
  DesignarJuradoDto,
  DictamenTemaDto,
  FijarRolTutorDto,
  ReasignarAsesorDto,
  RegistrarTemaDto,
} from './dto/tesis.dto.js';
import type { JuradoService } from './jurado.service.js';
import type { TesisService } from './tesis.service.js';

/** Endpoints de tesis (`/api/theses`). */
export class TesisController {
  readonly router: Router;

  constructor(
    private readonly tesis: TesisService,
    private readonly jurado: JuradoService,
    deps: AuthenticateDeps,
  ) {
    const router = protectedRouter(deps);

    router.get('/', validateQuery(ConsultaTesis), async (req, res) => {
      res.json(await this.tesis.listar(req.user as User, req.validatedQuery as ConsultaTesis));
    });

    // Debe ir antes de `/:id`.
    router.get('/mine', authorize('universitario'), async (req, res) => {
      res.json(await this.tesis.miTesis(req.user as User));
    });

    router.get('/:id', uuidParam('id'), async (req, res) => {
      res.json(await this.tesis.obtener(req.user as User, String(req.params.id)));
    });

    // El estudiante registra y corrige su tema; registrarlo crea su proyecto de grado.
    router.post('/mine', authorize('universitario'), validateBody(RegistrarTemaDto), async (req, res) => {
      res.status(201).json(await this.tesis.registrarTema(req.user as User, req.body as RegistrarTemaDto));
    });

    router.patch('/mine', authorize('universitario'), validateBody(ActualizarTemaDto), async (req, res) => {
      res.json(await this.tesis.actualizarTema(req.user as User, req.body as ActualizarTemaDto));
    });

    router.post(
      '/:id/topic-decision',
      authorize('administrador', 'docente'),
      uuidParam('id'),
      validateBody(DictamenTemaDto),
      async (req, res) => {
        res.json(await this.tesis.dictaminarTema(req.user as User, String(req.params.id), req.body as DictamenTemaDto));
      },
    );

    router.post('/', authorize('administrador'), validateBody(CrearTesisDto), async (req, res) => {
      res.status(201).json(await this.tesis.crear(req.body as CrearTesisDto));
    });

    router.patch(
      '/:id',
      authorize('administrador', 'docente'),
      uuidParam('id'),
      validateBody(ActualizarTesisDto),
      async (req, res) => {
        res.json(
          await this.tesis.actualizar(req.user as User, String(req.params.id), req.body as ActualizarTesisDto),
        );
      },
    );

    router.put(
      '/:id/tutors/:tutorId',
      authorize('administrador'),
      uuidParam('id', 'tutorId'),
      validateBody(FijarRolTutorDto),
      async (req, res) => {
        res.json(
          await this.tesis.asignarTutor(
            String(req.params.id),
            String(req.params.tutorId),
            (req.body as FijarRolTutorDto).role,
          ),
        );
      },
    );

    router.put(
      '/:id/advisor',
      authorize('administrador'),
      uuidParam('id'),
      validateBody(ReasignarAsesorDto),
      async (req, res) => {
        res.json(await this.tesis.reasignarAsesor(String(req.params.id), (req.body as ReasignarAsesorDto).tutorId));
      },
    );

    router.delete('/:id/tutors/:tutorId', authorize('administrador'), uuidParam('id', 'tutorId'), async (req, res) => {
      await this.tesis.quitarTutor(String(req.params.id), String(req.params.tutorId));
      res.status(204).end();
    });

    router.put(
      '/:id/jury',
      authorize('administrador'),
      uuidParam('id'),
      validateBody(DesignarJuradoDto),
      async (req, res) => {
        res.json(
          await this.jurado.designar(req.user as User, String(req.params.id), req.body as DesignarJuradoDto),
        );
      },
    );

    router.delete('/:id/jury', authorize('administrador'), uuidParam('id'), async (req, res) => {
      await this.jurado.quitar(String(req.params.id));
      res.status(204).end();
    });

    this.router = router;
  }
}
