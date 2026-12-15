import { Router } from 'express';
import type { DependenciasAutenticacion } from '../../core/autenticacion/autenticar.js';
import { autorizar } from '../../core/autenticacion/autorizar.js';
import { routerProtegido } from '../../core/http/router-protegido.js';
import { parametroUuid } from '../../core/http/parametro-uuid.js';
import { validarCuerpo, validarConsulta } from '../../core/http/validar.js';
import { subirUnArchivo } from '../../core/subidas/multer.js';
import type { Usuario } from '../usuarios/usuario.entity.js';
import type { AsignacionesService } from './asignaciones.service.js';
import { ActualizarAsignacionDto, ConsultaPagina, CrearAsignacionDto } from './dto/asignacion.dto.js';

/** Endpoints de entregas (`/api/asignaciones`, docente y administrador). */
export class AsignacionesController {
  readonly router: Router;

  constructor(private readonly asignaciones: AsignacionesService, dependencias: DependenciasAutenticacion) {
    const router = routerProtegido(dependencias);
    const subirArchivo = subirUnArchivo(dependencias.config);
    router.use(autorizar('docente', 'administrador'));

    router.post('/', validarCuerpo(CrearAsignacionDto), async (req, res) => {
      res.status(201).json(await this.asignaciones.crear(req.usuario as Usuario, req.body as CrearAsignacionDto));
    });

    router.get('/', validarConsulta(ConsultaPagina), async (req, res) => {
      res.json(await this.asignaciones.listar(req.usuario as Usuario, req.consultaValidada as ConsultaPagina));
    });

    router.get('/:id', parametroUuid('id'), async (req, res) => {
      res.json(await this.asignaciones.obtener(req.usuario as Usuario, String(req.params.id)));
    });

    router.patch('/:id', parametroUuid('id'), validarCuerpo(ActualizarAsignacionDto), async (req, res) => {
      res.json(
        await this.asignaciones.actualizar(
          req.usuario as Usuario,
          String(req.params.id),
          req.body as ActualizarAsignacionDto,
        ),
      );
    });

    router.post('/:id/materiales', parametroUuid('id'), subirArchivo, async (req, res) => {
      res
        .status(201)
        .json(await this.asignaciones.agregarMaterial(req.usuario as Usuario, String(req.params.id), req.file));
    });

    router.delete('/:id/materiales/:materialId', parametroUuid('id', 'materialId'), async (req, res) => {
      await this.asignaciones.quitarMaterial(
        req.usuario as Usuario,
        String(req.params.id),
        String(req.params.materialId),
      );
      res.status(204).end();
    });

    router.delete('/:id', parametroUuid('id'), async (req, res) => {
      await this.asignaciones.eliminar(req.usuario as Usuario, String(req.params.id));
      res.status(204).end();
    });

    this.router = router;
  }
}
