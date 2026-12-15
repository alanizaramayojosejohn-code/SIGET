import { Router } from 'express';
import type { DependenciasAutenticacion } from '../../core/autenticacion/autenticar.js';
import { autorizar } from '../../core/autenticacion/autorizar.js';
import { routerProtegido } from '../../core/http/router-protegido.js';
import { parametroUuid } from '../../core/http/parametro-uuid.js';
import { validarCuerpo, validarConsulta } from '../../core/http/validar.js';
import type { Usuario } from './usuario.entity.js';
import { FijarRolTutorDto } from '../tesis/dto/tesis.dto.js';
import type { TesisService } from '../tesis/tesis.service.js';
import { ActualizarUsuarioDto } from './dto/actualizar-usuario.dto.js';
import { CrearUsuarioDto } from './dto/crear-usuario.dto.js';
import { ListarUsuariosDto } from './dto/listar-usuarios.dto.js';
import type { UsuariosService } from './usuarios.service.js';

/** Endpoints de usuarios (`/api/usuarios`, solo administrador). */
export class UsuariosController {
  readonly router: Router;

  constructor(
    private readonly servicio: UsuariosService,
    private readonly tesis: TesisService,
    dependencias: DependenciasAutenticacion,
  ) {
    const router = routerProtegido(dependencias);

    // Tutores reservados del propio estudiante (aún sin tesis registrada).
    router.get('/yo/asesores', autorizar('universitario'), async (req, res) => {
      res.json(await this.tesis.tutoresDeEstudiante((req.usuario as Usuario).id));
    });

    router.use(autorizar('administrador'));

    router.get('/', validarConsulta(ListarUsuariosDto), async (req, res) => {
      const consulta = req.consultaValidada as ListarUsuariosDto;
      res.json(await this.servicio.listar(consulta.rol));
    });

    router.post('/', validarCuerpo(CrearUsuarioDto), async (req, res) => {
      res.status(201).json(await this.servicio.crear(req.body as CrearUsuarioDto));
    });

    router.get('/:id', parametroUuid('id'), async (req, res) => {
      res.json(await this.servicio.obtener(String(req.params.id)));
    });

    router.patch('/:id', parametroUuid('id'), validarCuerpo(ActualizarUsuarioDto), async (req, res) => {
      res.json(await this.servicio.actualizar(String(req.params.id), req.body as ActualizarUsuarioDto));
    });

    router.put(
      '/:id/asesores/:tutorId',
      parametroUuid('id', 'tutorId'),
      validarCuerpo(FijarRolTutorDto),
      async (req, res) => {
        res.json(
          await this.tesis.asignarTutorAEstudiante(
            String(req.params.id),
            String(req.params.tutorId),
            (req.body as FijarRolTutorDto).rol,
          ),
        );
      },
    );

    router.delete('/:id/asesores/:tutorId', parametroUuid('id', 'tutorId'), async (req, res) => {
      await this.tesis.quitarTutorAEstudiante(String(req.params.id), String(req.params.tutorId));
      res.status(204).end();
    });

    this.router = router;
  }
}
