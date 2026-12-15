import { Router } from 'express';
import type { DependenciasAutenticacion } from '../../core/autenticacion/autenticar.js';
import { autorizar } from '../../core/autenticacion/autorizar.js';
import { routerProtegido } from '../../core/http/router-protegido.js';
import { parametroUuid } from '../../core/http/parametro-uuid.js';
import { validarCuerpo, validarConsulta } from '../../core/http/validar.js';
import type { Usuario } from '../usuarios/usuario.entity.js';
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

/** Endpoints de tesis (`/api/tesis`). */
export class TesisController {
  readonly router: Router;

  constructor(
    private readonly tesis: TesisService,
    private readonly jurado: JuradoService,
    dependencias: DependenciasAutenticacion,
  ) {
    const router = routerProtegido(dependencias);

    router.get('/', validarConsulta(ConsultaTesis), async (req, res) => {
      res.json(await this.tesis.listar(req.usuario as Usuario, req.consultaValidada as ConsultaTesis));
    });

    // Debe ir antes de `/:id`.
    router.get('/mia', autorizar('universitario'), async (req, res) => {
      res.json(await this.tesis.miTesis(req.usuario as Usuario));
    });

    router.get('/:id', parametroUuid('id'), async (req, res) => {
      res.json(await this.tesis.obtener(req.usuario as Usuario, String(req.params.id)));
    });

    // El estudiante registra y corrige su tema; registrarlo crea su proyecto de grado.
    router.post('/mia', autorizar('universitario'), validarCuerpo(RegistrarTemaDto), async (req, res) => {
      res.status(201).json(await this.tesis.registrarTema(req.usuario as Usuario, req.body as RegistrarTemaDto));
    });

    router.patch('/mia', autorizar('universitario'), validarCuerpo(ActualizarTemaDto), async (req, res) => {
      res.json(await this.tesis.actualizarTema(req.usuario as Usuario, req.body as ActualizarTemaDto));
    });

    router.post(
      '/:id/dictamen-tema',
      autorizar('administrador', 'docente'),
      parametroUuid('id'),
      validarCuerpo(DictamenTemaDto),
      async (req, res) => {
        res.json(await this.tesis.dictaminarTema(req.usuario as Usuario, String(req.params.id), req.body as DictamenTemaDto));
      },
    );

    router.post('/', autorizar('administrador'), validarCuerpo(CrearTesisDto), async (req, res) => {
      res.status(201).json(await this.tesis.crear(req.body as CrearTesisDto));
    });

    router.patch(
      '/:id',
      autorizar('administrador', 'docente'),
      parametroUuid('id'),
      validarCuerpo(ActualizarTesisDto),
      async (req, res) => {
        res.json(
          await this.tesis.actualizar(req.usuario as Usuario, String(req.params.id), req.body as ActualizarTesisDto),
        );
      },
    );

    router.put(
      '/:id/tutores/:tutorId',
      autorizar('administrador'),
      parametroUuid('id', 'tutorId'),
      validarCuerpo(FijarRolTutorDto),
      async (req, res) => {
        res.json(
          await this.tesis.asignarTutor(
            String(req.params.id),
            String(req.params.tutorId),
            (req.body as FijarRolTutorDto).rol,
          ),
        );
      },
    );

    router.put(
      '/:id/asesor',
      autorizar('administrador'),
      parametroUuid('id'),
      validarCuerpo(ReasignarAsesorDto),
      async (req, res) => {
        res.json(await this.tesis.reasignarAsesor(String(req.params.id), (req.body as ReasignarAsesorDto).tutorId));
      },
    );

    router.delete('/:id/tutores/:tutorId', autorizar('administrador'), parametroUuid('id', 'tutorId'), async (req, res) => {
      await this.tesis.quitarTutor(String(req.params.id), String(req.params.tutorId));
      res.status(204).end();
    });

    router.put(
      '/:id/jurado',
      autorizar('administrador'),
      parametroUuid('id'),
      validarCuerpo(DesignarJuradoDto),
      async (req, res) => {
        res.json(
          await this.jurado.designar(req.usuario as Usuario, String(req.params.id), req.body as DesignarJuradoDto),
        );
      },
    );

    router.delete('/:id/jurado', autorizar('administrador'), parametroUuid('id'), async (req, res) => {
      await this.jurado.quitar(String(req.params.id));
      res.status(204).end();
    });

    this.router = router;
  }
}
