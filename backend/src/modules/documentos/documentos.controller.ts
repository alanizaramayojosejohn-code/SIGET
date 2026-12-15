import type { NextFunction, RequestHandler, Response } from 'express';
import { Router } from 'express';
import type { AuthenticateDeps } from '../../core/auth/authenticate.js';
import { authorize } from '../../core/auth/authorize.js';
import { BadRequestError } from '../../core/http/errors.js';
import { protectedRouter } from '../../core/http/protected-router.js';
import { uuidParam } from '../../core/http/uuid-param.js';
import { validateBody, validateQuery } from '../../core/http/validate.js';
import { uploadSingle } from '../../core/uploads/multer.js';
import { TIPOS_DOCUMENTO, type TipoDocumento } from './constantes.js';
import type { User } from '../usuarios/usuario.entity.js';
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

/** Valida `:type` (`perfil` o `proyecto`) y lo deja normalizado en `req.params`. */
const tipoDocumento: RequestHandler = (req, _res, next) => {
  const tipo = String(req.params.type ?? '');
  if (!TIPOS_DOCUMENTO.includes(tipo as TipoDocumento)) {
    next(new BadRequestError(`El tipo de documento debe ser: ${TIPOS_DOCUMENTO.join(', ')}`));
    return;
  }
  req.params.type = tipo;
  next();
};

/** Endpoints de documentos de etapa, avances, observaciones y dictámenes. */
export class DocumentosController {
  readonly router: Router;

  constructor(private readonly documentos: DocumentosService, deps: AuthenticateDeps) {
    const router = protectedRouter(deps);
    const subirArchivo = uploadSingle(deps.config);

    // ── Documentos y avances ────────────────────────────────────
    router.get('/:id/documents', uuidParam('id'), async (req, res) => {
      res.json(await this.documentos.obtenerDocumentos(req.user as User, String(req.params.id)));
    });

    router.get('/:id/documents/:type/advances', uuidParam('id'), tipoDocumento, async (req, res) => {
      res.json(
        await this.documentos.listarAvances(
          req.user as User,
          String(req.params.id),
          req.params.type as TipoDocumento,
        ),
      );
    });

    router.post(
      '/:id/documents/:type/advances',
      authorize('universitario'),
      uuidParam('id'),
      tipoDocumento,
      subirArchivo,
      validateBody(SubirAvanceDto),
      async (req, res) => {
        const dto = req.body as SubirAvanceDto;
        res.status(201).json(
          await this.documentos.subirAvance(
            req.user as User,
            String(req.params.id),
            req.params.type as TipoDocumento,
            req.file,
            dto.comment,
            dto.taskId,
          ),
        );
      },
    );

    router.get('/:id/documents/:type/jury-result', uuidParam('id'), tipoDocumento, async (req, res) => {
      res.json(
        await this.documentos.resultadoJurado(
          req.user as User,
          String(req.params.id),
          req.params.type as TipoDocumento,
        ),
      );
    });

    // ── Envío formal y votos ────────────────────────────────────
    router.post(
      '/:id/documents/:type/submissions',
      authorize('universitario'),
      uuidParam('id'),
      tipoDocumento,
      validateBody(EnviarEtapaDto),
      async (req, res) => {
        res.status(201).json(
          await this.documentos.enviarEtapa(
            req.user as User,
            String(req.params.id),
            req.params.type as TipoDocumento,
            (req.body as EnviarEtapaDto).advanceId,
          ),
        );
      },
    );

    router.post(
      '/:id/documents/:type/send-to-jury',
      authorize('administrador'),
      uuidParam('id'),
      tipoDocumento,
      async (req, res) => {
        res.json(
          await this.documentos.enviarAlJurado(
            req.user as User,
            String(req.params.id),
            req.params.type as TipoDocumento,
          ),
        );
      },
    );

    router.post(
      '/:id/documents/:type/jury-decision',
      authorize('docente', 'jurado'),
      uuidParam('id'),
      tipoDocumento,
      validateBody(DictamenJuradoDto),
      async (req, res) => {
        res.json(
          await this.documentos.dictaminarJurado(
            req.user as User,
            String(req.params.id),
            req.params.type as TipoDocumento,
            req.body as DictamenJuradoDto,
          ),
        );
      },
    );

    router.post(
      '/advances/:advanceId/review',
      authorize('administrador', 'docente'),
      uuidParam('advanceId'),
      validateBody(RevisarAvanceDto),
      async (req, res) => {
        res.json(
          await this.documentos.revisarAvance(
            req.user as User,
            String(req.params.advanceId),
            req.body as RevisarAvanceDto,
          ),
        );
      },
    );

    // ── Archivo del avance ──────────────────────────────────────
    router.get('/advances/:advanceId/file', uuidParam('advanceId'), async (req, res, next) => {
      const inline = req.query.inline === 'true' || req.query.inline === '1';
      const archivo = await this.documentos.descargarAvance(
        req.user as User,
        String(req.params.advanceId),
        inline,
      );
      enviarArchivo(res, next, archivo);
    });

    // ── Observaciones ───────────────────────────────────────────
    router.get(
      '/advances/:advanceId/observations',
      uuidParam('advanceId'),
      validateQuery(ConsultaObservacionesAvance),
      async (req, res) => {
        const consulta = req.validatedQuery as ConsultaObservacionesAvance;
        const filas = await this.documentos.listarObservaciones(req.user as User, String(req.params.advanceId));
        res.json(consulta.estado ? filas.filter((o) => o.status === consulta.estado) : filas);
      },
    );

    router.post(
      '/advances/:advanceId/observations',
      authorize('administrador', 'docente', 'jurado'),
      uuidParam('advanceId'),
      validateBody(CrearObservacionAvanceDto),
      async (req, res) => {
        res
          .status(201)
          .json(
            await this.documentos.crearObservacion(
              req.user as User,
              String(req.params.advanceId),
              req.body as CrearObservacionAvanceDto,
            ),
          );
      },
    );

    router.patch(
      '/advance-observations/:observationId',
      uuidParam('observationId'),
      validateBody(ActualizarObservacionAvanceDto),
      async (req, res) => {
        res.json(
          await this.documentos.actualizarObservacion(
            req.user as User,
            String(req.params.observationId),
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
