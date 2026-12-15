import { Router } from 'express';
import type { DependenciasAutenticacion } from '../../core/autenticacion/autenticar.js';
import { autorizar } from '../../core/autenticacion/autorizar.js';
import { routerProtegido } from '../../core/http/router-protegido.js';
import { parametroUuid } from '../../core/http/parametro-uuid.js';
import { validarCuerpo, validarConsulta } from '../../core/http/validar.js';
import type { Usuario } from '../usuarios/usuario.entity.js';
import type { DefensasService } from './defensas.service.js';
import {
  ActualizarDefensaDto,
  CrearDefensaDto,
  ListarDefensasDto,
  NotaDefensaDto,
} from './dto/defensa.dto.js';

/** Endpoints de defensas (`/api/defensas`). */
export class DefensasController {
  readonly router: Router;

  constructor(private readonly defensas: DefensasService, dependencias: DependenciasAutenticacion) {
    const router = routerProtegido(dependencias);

    router.get('/', validarConsulta(ListarDefensasDto), async (req, res) => {
      res.json(await this.defensas.listar(req.usuario as Usuario, req.consultaValidada as ListarDefensasDto));
    });

    router.get('/:id', parametroUuid('id'), async (req, res) => {
      res.json(await this.defensas.obtener(req.usuario as Usuario, String(req.params.id)));
    });

    router.post('/', autorizar('administrador'), validarCuerpo(CrearDefensaDto), async (req, res) => {
      res.status(201).json(await this.defensas.programar(req.usuario as Usuario, req.body as CrearDefensaDto));
    });

    router.patch(
      '/:id',
      autorizar('administrador'),
      parametroUuid('id'),
      validarCuerpo(ActualizarDefensaDto),
      async (req, res) => {
        res.json(
          await this.defensas.actualizar(
            req.usuario as Usuario,
            String(req.params.id),
            req.body as ActualizarDefensaDto,
          ),
        );
      },
    );

    router.delete('/:id', autorizar('administrador'), parametroUuid('id'), async (req, res) => {
      await this.defensas.eliminar(String(req.params.id));
      res.status(204).end();
    });

    router.post(
      '/:id/realizar',
      autorizar('administrador', 'jurado', 'docente'),
      parametroUuid('id'),
      async (req, res) => {
        res.json(await this.defensas.realizar(req.usuario as Usuario, String(req.params.id)));
      },
    );

    // Registra la calificación final (0–100) y cierra el acta.
    router.put(
      '/:id/nota',
      autorizar('administrador', 'jurado', 'docente'),
      parametroUuid('id'),
      validarCuerpo(NotaDefensaDto),
      async (req, res) => {
        res.json(
          await this.defensas.calificar(req.usuario as Usuario, String(req.params.id), req.body as NotaDefensaDto),
        );
      },
    );

    this.router = router;
  }
}
