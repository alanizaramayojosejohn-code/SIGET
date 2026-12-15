import { Router } from 'express';
import type { DependenciasAutenticacion } from '../../core/autenticacion/autenticar.js';
import { autorizar } from '../../core/autenticacion/autorizar.js';
import { routerProtegido } from '../../core/http/router-protegido.js';
import { parametroUuid } from '../../core/http/parametro-uuid.js';
import { validarCuerpo, validarConsulta } from '../../core/http/validar.js';
import {
  ActualizarLineaDto,
  ActualizarPeriodoDto,
  ConsultaLineas,
  CrearLineaDto,
  CrearPeriodoDto,
} from './dto/catalogo.dto.js';
import type { CatalogosService } from './catalogos.service.js';

/** Endpoints de catálogos (`/api/catalogos`). */
export class CatalogosController {
  readonly router: Router;

  constructor(private readonly servicio: CatalogosService, dependencias: DependenciasAutenticacion) {
    const router = routerProtegido(dependencias);

    router.get('/carreras', async (_req, res) => {
      res.json(await this.servicio.listarCarreras());
    });

    router.get('/lineas', validarConsulta(ConsultaLineas), async (req, res) => {
      res.json(await this.servicio.listarLineas(req.consultaValidada as ConsultaLineas));
    });

    router.post('/lineas', autorizar('administrador'), validarCuerpo(CrearLineaDto), async (req, res) => {
      res.status(201).json(await this.servicio.crearLinea(req.body as CrearLineaDto));
    });

    router.patch(
      '/lineas/:id',
      autorizar('administrador'),
      parametroUuid('id'),
      validarCuerpo(ActualizarLineaDto),
      async (req, res) => {
        res.json(await this.servicio.actualizarLinea(String(req.params.id), req.body as ActualizarLineaDto));
      },
    );

    router.delete('/lineas/:id', autorizar('administrador'), parametroUuid('id'), async (req, res) => {
      await this.servicio.eliminarLinea(String(req.params.id));
      res.status(204).end();
    });

    router.get('/periodos', async (_req, res) => {
      res.json(await this.servicio.listarPeriodos());
    });

    router.post('/periodos', autorizar('administrador'), validarCuerpo(CrearPeriodoDto), async (req, res) => {
      res.status(201).json(await this.servicio.crearPeriodo(req.body as CrearPeriodoDto));
    });

    router.patch(
      '/periodos/:id',
      autorizar('administrador'),
      parametroUuid('id'),
      validarCuerpo(ActualizarPeriodoDto),
      async (req, res) => {
        res.json(await this.servicio.actualizarPeriodo(String(req.params.id), req.body as ActualizarPeriodoDto));
      },
    );

    this.router = router;
  }
}
