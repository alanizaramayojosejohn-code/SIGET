import { Router } from 'express';
import type { DependenciasAutenticacion } from '../../core/autenticacion/autenticar.js';
import { routerProtegido } from '../../core/http/router-protegido.js';
import { parametroUuid } from '../../core/http/parametro-uuid.js';
import { validarConsulta } from '../../core/http/validar.js';
import type { Usuario } from '../usuarios/usuario.entity.js';
import { ConsultaTareas } from './dto/asignacion.dto.js';
import type { ArchivoDescarga, TareasService } from './tareas.service.js';

/** Endpoints de tareas (`/api/tareas`). */
export class TareasController {
  readonly router: Router;

  constructor(private readonly tareas: TareasService, dependencias: DependenciasAutenticacion) {
    const router = routerProtegido(dependencias);

    router.get('/', validarConsulta(ConsultaTareas), async (req, res) => {
      res.json(await this.tareas.listar(req.usuario as Usuario, req.consultaValidada as ConsultaTareas));
    });

    router.get('/:id', parametroUuid('id'), async (req, res) => {
      res.json(await this.tareas.obtener(req.usuario as Usuario, String(req.params.id)));
    });

    router.get('/:id/materiales/:materialId/archivo', parametroUuid('id', 'materialId'), async (req, res, next) => {
      const archivo = await this.tareas.descargarMaterial(
        req.usuario as Usuario,
        String(req.params.id),
        String(req.params.materialId),
      );
      enviarArchivo(res, next, archivo);
    });

    this.router = router;
  }
}

function enviarArchivo(
  res: import('express').Response,
  next: import('express').NextFunction,
  archivo: ArchivoDescarga,
) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Content-Type', archivo.tipoMime);
  res.setHeader('Content-Disposition', `${archivo.disposicion}; filename*=UTF-8''${archivo.nombre}`);
  archivo.contenido.on('error', next);
  archivo.contenido.pipe(res);
}
