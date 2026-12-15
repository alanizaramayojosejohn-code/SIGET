import { ErrorSolicitudInvalida, ErrorProhibido, ErrorNoEncontrado } from '../../core/http/errores.js';
import type { AsignacionesRepository } from '../asignaciones/asignaciones.repository.js';
import type { DefensasRepository } from '../defensas/defensas.repository.js';
import type { TesisRepository } from '../tesis/tesis.repository.js';
import type { Usuario } from '../usuarios/usuario.entity.js';
import type { CronogramaRepository } from './cronograma.repository.js';
import type { ActualizarEventoDto, ConsultaCronograma, CrearEventoDto } from './dto/evento.dto.js';
import type { Evento } from './evento.entity.js';

const DIA = 86_400_000;
const RANGO_POR_DEFECTO_DIAS = 60;
const RANGO_MAXIMO_DIAS = 366;
const MAX_ELEMENTOS = 300;

/** Lo que el cronograma muestra: eventos guardados y fechas límite que se derivan de las entregas. */
export interface ElementoCronograma {
  id: string;
  tipo: 'reunion' | 'hito' | 'entrega' | 'sustentacion';
  titulo: string;
  detalle: string;
  iniciaEn: string;
  lugar: string | null;
  tesis: { id: string; codigo: string; nombreEstudiante: string } | null;
  /** De dónde sale el elemento, para que el frontend pueda enlazarlo. */
  ref: { tipo: 'evento' | 'tarea' | 'asignacion' | 'defensa'; id: string };
  /** Quién creó el evento guardado (puede editarlo o borrarlo); `null` en las fechas derivadas. */
  creadoPor?: { id: string; nombre: string } | null;
}

const ESTADOS_ABIERTOS = ['pendiente', 'observado'];

export const vistaEvento = (e: Evento) => ({
  id: e.id,
  tipo: e.tipo,
  titulo: e.titulo,
  detalle: e.detalle,
  iniciaEn: e.iniciaEn,
  lugar: e.lugar,
  tesis: e.tesis ? { id: e.tesis.id, codigo: e.tesis.codigo, nombreEstudiante: e.tesis.estudiante.nombre } : null,
  creadoPor: { id: e.creador.id, nombre: e.creador.nombre },
});

/** Cronograma: hitos, reuniones, fechas límite de entregas y defensas programadas. */
export class CronogramaService {
  constructor(
    private readonly repo: CronogramaRepository,
    private readonly asignaciones: AsignacionesRepository,
    private readonly defensas: DefensasRepository,
    private readonly tesis: TesisRepository,
  ) {}

  // ── Cronograma ───────────────────────────────────────────────

  async cronograma(usuario: Usuario, consulta: ConsultaCronograma): Promise<{ desde: string; hasta: string; datos: ElementoCronograma[] }> {
    const desde = consulta.desde ? new Date(consulta.desde) : new Date();
    const hasta = consulta.hasta
      ? new Date(consulta.hasta)
      : new Date(desde.getTime() + RANGO_POR_DEFECTO_DIAS * DIA);
    if (hasta <= desde) throw new ErrorSolicitudInvalida('`hasta` debe ser posterior a `desde`');
    if (hasta.getTime() - desde.getTime() > RANGO_MAXIMO_DIAS * DIA) {
      throw new ErrorSolicitudInvalida(`El rango no puede superar ${RANGO_MAXIMO_DIAS} días`);
    }

    const [guardados, fechasLimite, defensas] = await Promise.all([
      this.eventosGuardados(usuario, desde, hasta),
      this.fechasLimite(usuario, desde, hasta),
      this.defensasProgramadas(usuario, desde, hasta),
    ]);

    const datos = [...guardados, ...fechasLimite, ...defensas]
      .sort((a, b) => a.iniciaEn.localeCompare(b.iniciaEn) || a.id.localeCompare(b.id))
      .slice(0, MAX_ELEMENTOS);
    return { desde: desde.toISOString(), hasta: hasta.toISOString(), datos };
  }

  private async eventosGuardados(usuario: Usuario, desde: Date, hasta: Date): Promise<ElementoCronograma[]> {
    const filas = await this.repo.eventosVisibles(usuario, desde, hasta, MAX_ELEMENTOS);
    return filas.map((e) => ({
      id: e.id,
      tipo: e.tipo,
      titulo: e.titulo,
      detalle: e.detalle,
      iniciaEn: e.iniciaEn.toISOString(),
      lugar: e.lugar,
      tesis: e.tesis ? { id: e.tesis.id, codigo: e.tesis.codigo, nombreEstudiante: e.tesis.estudiante.nombre } : null,
      ref: { tipo: 'evento', id: e.id },
      creadoPor: { id: e.creador.id, nombre: e.creador.nombre },
    }));
  }

  /** Defensas programadas de las tesis a las que el usuario tiene acceso. */
  private async defensasProgramadas(usuario: Usuario, desde: Date, hasta: Date): Promise<ElementoCronograma[]> {
    const filas = await this.defensas.programadasVisibles(usuario, desde, hasta, MAX_ELEMENTOS);
    return filas.map((d) => ({
      id: d.id,
      tipo: 'sustentacion',
      titulo: `Defensa: ${d.tesis.estudiante.nombre}`,
      detalle: d.tesis.titulo,
      iniciaEn: d.iniciaEn.toISOString(),
      lugar: d.lugar,
      tesis: { id: d.tesis.id, codigo: d.tesis.codigo, nombreEstudiante: d.tesis.estudiante.nombre },
      ref: { tipo: 'defensa', id: d.id },
    }));
  }

  /** Fechas límite de entregas aún abiertas: una por tarea (estudiante) o por entrega (docente). */
  private async fechasLimite(usuario: Usuario, desde: Date, hasta: Date): Promise<ElementoCronograma[]> {
    if (usuario.rol === 'universitario') {
      const filas = await this.asignaciones.tareasAbiertasDeEstudiante(usuario.id, ESTADOS_ABIERTOS, desde, hasta);
      return filas.map((k) => ({
        id: k.id,
        tipo: 'entrega',
        titulo: `Entrega: ${k.asignacion.titulo}`,
        detalle: k.asignacion.creador.nombre,
        iniciaEn: k.asignacion.venceEn.toISOString(),
        lugar: null,
        tesis: { id: k.tesis.id, codigo: k.tesis.codigo, nombreEstudiante: k.tesis.estudiante.nombre },
        ref: { tipo: 'tarea', id: k.id },
      }));
    }

    if (usuario.rol === 'docente') {
      const filas = await this.asignaciones.entregasConPendientes(usuario.id, ESTADOS_ABIERTOS, desde, hasta);
      return filas.map((a) => ({
        id: a.id,
        tipo: 'entrega',
        titulo: `Vence: ${a.titulo}`,
        detalle: `${a.pendientes} estudiante${a.pendientes === 1 ? '' : 's'} sin entregar`,
        iniciaEn: new Date(a.venceEn).toISOString(),
        lugar: null,
        tesis: null,
        ref: { tipo: 'asignacion', id: a.id },
      }));
    }

    return [];
  }

  // ── Eventos ──────────────────────────────────────────────────

  async crear(usuario: Usuario, dto: CrearEventoDto) {
    let tesisId: string | null = null;

    if (dto.tipo === 'hito') {
      if (usuario.rol !== 'administrador') throw new ErrorProhibido('Solo coordinación crea hitos');
      if (dto.tesisId) throw new ErrorSolicitudInvalida('Un hito es global: no lleva tesis');
    } else {
      if (!dto.tesisId) throw new ErrorSolicitudInvalida('Una reunión necesita la tesis del estudiante');
      if (!(await this.tesis.existePorId(dto.tesisId))) throw new ErrorSolicitudInvalida('La tesis no existe');
      if (
        usuario.rol !== 'administrador' &&
        !(await this.tesis.esTutor(dto.tesisId, usuario.id))
      ) {
        throw new ErrorProhibido('Solo puedes citar a estudiantes que tutoras');
      }
      tesisId = dto.tesisId;
    }

    const guardado = await this.repo.crear({
      tipo: dto.tipo,
      titulo: dto.titulo.trim(),
      detalle: dto.detalle?.trim() ?? '',
      iniciaEn: new Date(dto.iniciaEn),
      lugar: dto.lugar?.trim() ?? null,
      tesisId,
      creadoPor: usuario.id,
    });
    return this.obtener(guardado.id);
  }

  async actualizar(usuario: Usuario, id: string, dto: ActualizarEventoDto) {
    const evento = await this.propio(usuario, id);
    if (dto.titulo !== undefined) evento.titulo = dto.titulo.trim();
    if (dto.detalle !== undefined) evento.detalle = dto.detalle.trim();
    if (dto.iniciaEn !== undefined) evento.iniciaEn = new Date(dto.iniciaEn);
    if (dto.lugar !== undefined) evento.lugar = dto.lugar.trim();
    await this.repo.guardar(evento);
    return this.obtener(id);
  }

  async eliminar(usuario: Usuario, id: string) {
    const evento = await this.propio(usuario, id);
    await this.repo.eliminar(evento);
  }

  private async obtener(id: string) {
    const evento = await this.repo.buscarCompleto(id);
    if (!evento) throw new ErrorNoEncontrado('Evento no encontrado');
    return vistaEvento(evento);
  }

  /** Solo quien creó el evento (o un administrador) lo modifica. */
  private async propio(usuario: Usuario, id: string) {
    const evento = await this.repo.buscarSimple(id);
    if (!evento) throw new ErrorNoEncontrado('Evento no encontrado');
    if (usuario.rol !== 'administrador' && evento.creadoPor !== usuario.id) {
      throw new ErrorProhibido('Este evento lo creó otro usuario');
    }
    return evento;
  }
}
