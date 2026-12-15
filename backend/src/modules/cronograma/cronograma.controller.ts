import { Router } from 'express';
import type { DependenciasAutenticacion } from '../../core/autenticacion/autenticar.js';
import { autorizar } from '../../core/autenticacion/autorizar.js';
import { routerProtegido } from '../../core/http/router-protegido.js';
import { parametroUuid } from '../../core/http/parametro-uuid.js';
import { validarCuerpo, validarConsulta } from '../../core/http/validar.js';
import type { Usuario } from '../usuarios/usuario.entity.js';
import { ActualizarEventoDto, ConsultaCronograma, CrearEventoDto } from './dto/evento.dto.js';
import type { CronogramaService } from './cronograma.service.js';

/** Endpoints del cronograma (`/api/cronograma`, `/api/eventos`). */
export class CronogramaController {
  /** Router del cronograma, montado en `/api/cronograma`. */
  readonly router: Router;
  /** Router de eventos, montado en `/api/eventos`. */
  readonly routerEventos: Router;

  constructor(private readonly cronograma: CronogramaService, dependencias: DependenciasAutenticacion) {
    const agenda = routerProtegido(dependencias);
    agenda.get('/', validarConsulta(ConsultaCronograma), async (req, res) => {
      res.json(await this.cronograma.cronograma(req.usuario as Usuario, req.consultaValidada as ConsultaCronograma));
    });
    this.router = agenda;

    const eventos = routerProtegido(dependencias);
    const gestores = autorizar('docente', 'administrador');

    eventos.post('/', gestores, validarCuerpo(CrearEventoDto), async (req, res) => {
      res.status(201).json(await this.cronograma.crear(req.usuario as Usuario, req.body as CrearEventoDto));
    });

    eventos.patch('/:id', gestores, parametroUuid('id'), validarCuerpo(ActualizarEventoDto), async (req, res) => {
      res.json(
        await this.cronograma.actualizar(
          req.usuario as Usuario,
          String(req.params.id),
          req.body as ActualizarEventoDto,
        ),
      );
    });

    eventos.delete('/:id', gestores, parametroUuid('id'), async (req, res) => {
      await this.cronograma.eliminar(req.usuario as Usuario, String(req.params.id));
      res.status(204).end();
    });

    this.routerEventos = eventos;
  }
}
