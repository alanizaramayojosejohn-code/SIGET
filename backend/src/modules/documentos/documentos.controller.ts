import type { NextFunction, RequestHandler, Response } from 'express';
import { Router } from 'express';
import type { DependenciasAutenticacion } from '../../core/autenticacion/autenticar.js';
import { autorizar } from '../../core/autenticacion/autorizar.js';
import { ErrorSolicitudInvalida } from '../../core/http/errores.js';
import { routerProtegido } from '../../core/http/router-protegido.js';
import { parametroUuid } from '../../core/http/parametro-uuid.js';
import { validarCuerpo, validarConsulta } from '../../core/http/validar.js';
import { subirUnArchivo } from '../../core/subidas/multer.js';
import { TIPOS_DOCUMENTO, type TipoDocumento } from './constantes.js';
import type { Usuario } from '../usuarios/usuario.entity.js';
import type { ArchivoDescarga, DocumentosService } from './documentos.service.js';
import {
  ActualizarObservacionAvanceDto,
  ConsultaObservacionesAvance,
  CrearObservacionAvanceDto,
  DictamenJuradoDto,
  EnviarEtapaDto,
  RevisarAvanceDto,
  SubirAvanceDto,
} from './dto/documento.dto.js';

/** Valida `:tipo` (`perfil` o `proyecto`) y lo deja normalizado en `req.params`. */
const tipoDocumento: RequestHandler = (req, _res, next) => {
  const tipo = String(req.params.tipo ?? '');
  if (!TIPOS_DOCUMENTO.includes(tipo as TipoDocumento)) {
    next(new ErrorSolicitudInvalida(`El tipo de documento debe ser: ${TIPOS_DOCUMENTO.join(', ')}`));
    return;
  }
  req.params.tipo = tipo;
  next();
};

/** Endpoints de documentos de etapa, avances, observaciones y dictámenes. */
export class DocumentosController {
  readonly router: Router;

  constructor(private readonly documentos: DocumentosService, dependencias: DependenciasAutenticacion) {
    const router = routerProtegido(dependencias);
    const subirArchivo = subirUnArchivo(dependencias.config);

    // ── Documentos y avances ────────────────────────────────────
    router.get('/:id/documentos', parametroUuid('id'), async (req, res) => {
      res.json(await this.documentos.obtenerDocumentos(req.usuario as Usuario, String(req.params.id)));
    });

    router.get('/:id/documentos/:tipo/avances', parametroUuid('id'), tipoDocumento, async (req, res) => {
      res.json(
        await this.documentos.listarAvances(
          req.usuario as Usuario,
          String(req.params.id),
          req.params.tipo as TipoDocumento,
        ),
      );
    });

    router.post(
      '/:id/documentos/:tipo/avances',
      autorizar('universitario'),
      parametroUuid('id'),
      tipoDocumento,
      subirArchivo,
      validarCuerpo(SubirAvanceDto),
      async (req, res) => {
        const dto = req.body as SubirAvanceDto;
        res.status(201).json(
          await this.documentos.subirAvance(
            req.usuario as Usuario,
            String(req.params.id),
            req.params.tipo as TipoDocumento,
            req.file,
            dto.comentario,
            dto.tareaId,
          ),
        );
      },
    );

    router.get('/:id/documentos/:tipo/resultado-jurado', parametroUuid('id'), tipoDocumento, async (req, res) => {
      res.json(
        await this.documentos.resultadoJurado(
          req.usuario as Usuario,
          String(req.params.id),
          req.params.tipo as TipoDocumento,
        ),
      );
    });

    // ── Envío formal y votos ────────────────────────────────────
    router.post(
      '/:id/documentos/:tipo/envios',
      autorizar('universitario'),
      parametroUuid('id'),
      tipoDocumento,
      validarCuerpo(EnviarEtapaDto),
      async (req, res) => {
        res.status(201).json(
          await this.documentos.enviarEtapa(
            req.usuario as Usuario,
            String(req.params.id),
            req.params.tipo as TipoDocumento,
            (req.body as EnviarEtapaDto).avanceId,
          ),
        );
      },
    );

    router.post(
      '/:id/documentos/:tipo/enviar-al-jurado',
      autorizar('administrador'),
      parametroUuid('id'),
      tipoDocumento,
      async (req, res) => {
        res.json(
          await this.documentos.enviarAlJurado(
            req.usuario as Usuario,
            String(req.params.id),
            req.params.tipo as TipoDocumento,
          ),
        );
      },
    );

    router.post(
      '/:id/documentos/:tipo/dictamen-jurado',
      autorizar('docente', 'jurado'),
      parametroUuid('id'),
      tipoDocumento,
      validarCuerpo(DictamenJuradoDto),
      async (req, res) => {
        res.json(
          await this.documentos.dictaminarJurado(
            req.usuario as Usuario,
            String(req.params.id),
            req.params.tipo as TipoDocumento,
            req.body as DictamenJuradoDto,
          ),
        );
      },
    );

    router.post(
      '/avances/:avanceId/revision',
      autorizar('administrador', 'docente'),
      parametroUuid('avanceId'),
      validarCuerpo(RevisarAvanceDto),
      async (req, res) => {
        res.json(
          await this.documentos.revisarAvance(
            req.usuario as Usuario,
            String(req.params.avanceId),
            req.body as RevisarAvanceDto,
          ),
        );
      },
    );

    // ── Archivo del avance ──────────────────────────────────────
    router.get('/avances/:avanceId/archivo', parametroUuid('avanceId'), async (req, res, next) => {
      const inline = req.query.inline === 'true' || req.query.inline === '1';
      const archivo = await this.documentos.descargarAvance(
        req.usuario as Usuario,
        String(req.params.avanceId),
        inline,
      );
      enviarArchivo(res, next, archivo);
    });

    // ── Observaciones ───────────────────────────────────────────
    router.get(
      '/avances/:avanceId/observaciones',
      parametroUuid('avanceId'),
      validarConsulta(ConsultaObservacionesAvance),
      async (req, res) => {
        const consulta = req.consultaValidada as ConsultaObservacionesAvance;
        const filas = await this.documentos.listarObservaciones(req.usuario as Usuario, String(req.params.avanceId));
        res.json(consulta.estado ? filas.filter((o) => o.estado === consulta.estado) : filas);
      },
    );

    router.post(
      '/avances/:avanceId/observaciones',
      autorizar('administrador', 'docente', 'jurado'),
      parametroUuid('avanceId'),
      validarCuerpo(CrearObservacionAvanceDto),
      async (req, res) => {
        res
          .status(201)
          .json(
            await this.documentos.crearObservacion(
              req.usuario as Usuario,
              String(req.params.avanceId),
              req.body as CrearObservacionAvanceDto,
            ),
          );
      },
    );

    router.patch(
      '/observaciones-avance/:observacionId',
      parametroUuid('observacionId'),
      validarCuerpo(ActualizarObservacionAvanceDto),
      async (req, res) => {
        res.json(
          await this.documentos.actualizarObservacion(
            req.usuario as Usuario,
            String(req.params.observacionId),
            req.body as ActualizarObservacionAvanceDto,
          ),
        );
      },
    );

    this.router = router;
  }
}

function enviarArchivo(res: Response, next: NextFunction, archivo: ArchivoDescarga) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Content-Type', archivo.tipoMime);
  res.setHeader('Content-Disposition', `${archivo.disposicion}; filename*=UTF-8''${archivo.nombre}`);
  archivo.contenido.on('error', next);
  archivo.contenido.pipe(res);
}
