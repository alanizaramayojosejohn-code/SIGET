import { Router } from 'express';
import type { DependenciasAutenticacion } from '../../core/autenticacion/autenticar.js';
import { autorizar } from '../../core/autenticacion/autorizar.js';
import { routerProtegido } from '../../core/http/router-protegido.js';
import { parametroUuid } from '../../core/http/parametro-uuid.js';
import { validarConsulta } from '../../core/http/validar.js';
import type { Usuario } from '../usuarios/usuario.entity.js';
import type { AuditoriaService } from './auditoria.service.js';
import { ConsultaAuditoria, ConsultaHistorialTesis } from './dto/auditoria.dto.js';

/** Endpoints de historial (`/api/tesis/:id/historial` y `/api/auditoria`). */
export class AuditoriaController {
  /** Router del historial global, montado en `/api/auditoria`. */
  readonly router: Router;
  /** Router del historial de una tesis, montado en `/api/tesis`. */
  readonly routerTesis: Router;

  constructor(private readonly auditoria: AuditoriaService, dependencias: DependenciasAutenticacion) {
    const historialTesis = routerProtegido(dependencias);
    historialTesis.get('/:id/historial', parametroUuid('id'), validarConsulta(ConsultaHistorialTesis), async (req, res) => {
      res.json(
        await this.auditoria.paraTesis(
          req.usuario as Usuario,
          String(req.params.id),
          req.consultaValidada as ConsultaHistorialTesis,
        ),
      );
    });
    this.routerTesis = historialTesis;

    const global = routerProtegido(dependencias);
    global.get('/', autorizar('administrador'), validarConsulta(ConsultaAuditoria), async (req, res) => {
      res.json(await this.auditoria.listar(req.consultaValidada as ConsultaAuditoria));
    });
    this.router = global;
  }
}
