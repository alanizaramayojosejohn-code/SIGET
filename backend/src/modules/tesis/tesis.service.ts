import type { ConfigApp } from '../../config/entorno.js';
import { ErrorSolicitudInvalida, ErrorConflicto, ErrorProhibido, ErrorNoEncontrado } from '../../core/http/errores.js';
import type { Tesis } from './tesis.entity.js';
import { tieneRol } from '../usuarios/rol-usuario.js';
import type { Usuario } from '../usuarios/usuario.entity.js';
import type { UsuariosRepository } from '../usuarios/usuarios.repository.js';
import { ESTADOS_ASESOR, ESTADOS_POST_JURADO, ROLES_TUTOR, type RolTutor } from './constantes.js';
import type {
  ActualizarTemaDto,
  ActualizarTesisDto,
  AsignacionTutorDto,
  ConsultaTesis,
  CrearTesisDto,
  DictamenTemaDto,
  RegistrarTemaDto,
} from './dto/tesis.dto.js';
import { aVista } from './tesis.mapper.js';
import type { TesisRepository } from './tesis.repository.js';

const VIOLACION_UNICA_POSTGRES = '23505';
const esViolacionUnica = (error: unknown) => (error as { code?: string }).code === VIOLACION_UNICA_POSTGRES;

/** Periodo `AAAA-I` (enero–junio) o `AAAA-II` cuando el catálogo no marca uno vigente. */
const periodoPorFecha = (fecha: Date) => `${fecha.getFullYear()}-${fecha.getMonth() < 6 ? 'I' : 'II'}`;

/** Lógica de tesis: listado por rol, alta, edición, tutores y carga de asesores. */
export class TesisService {
  constructor(
    private readonly tesis: TesisRepository,
    private readonly usuarios: UsuariosRepository,
    private readonly config: ConfigApp,
  ) {}

  // ── Lectura ──────────────────────────────────────────────────

  /** Lista paginada, limitada a lo que el usuario puede ver según su rol. */
  async listar(usuario: Usuario, consulta: ConsultaTesis) {
    const [filas, total] = await this.tesis.listarVisibles(usuario, consulta);

    return { datos: filas.map(aVista), total, pagina: consulta.pagina, limite: consulta.limite };
  }

  async miTesis(usuario: Usuario) {
    const tesis = await this.tesis.buscarPorEstudiante(usuario.id);
    if (!tesis) throw new ErrorNoEncontrado('Aún no tienes una tesis registrada');
    return aVista(tesis);
  }

  async obtener(usuario: Usuario, id: string) {
    const tesis = await this.cargar(id);
    this.verificarPuedeVer(usuario, tesis);
    return aVista(tesis);
  }

  /** Carga la tesis comprobando que el usuario tiene acceso a ella (404 si no existe, 403 si no es suya). */
  async acceder(usuario: Usuario, id: string): Promise<Tesis> {
    const tesis = await this.cargar(id);
    this.verificarPuedeVer(usuario, tesis);
    return tesis;
  }

  private async cargar(id: string) {
    const tesis = await this.tesis.buscarPorId(id);
    if (!tesis) throw new ErrorNoEncontrado('Tesis no encontrada');
    return tesis;
  }

  private verificarPuedeVer(usuario: Usuario, tesis: Tesis) {
    const permitido =
      usuario.rol === 'administrador' ||
      (usuario.rol === 'universitario' && tesis.estudianteId === usuario.id) ||
      (['docente', 'jurado'].includes(usuario.rol) &&
        tesis.jurado.some((vinculo) => vinculo.juradoId === usuario.id)) ||
      (usuario.rol === 'docente' && tesis.tutores.some((vinculo) => vinculo.tutorId === usuario.id));
    if (!permitido) throw new ErrorProhibido('No tienes acceso a esta tesis');
  }

  // ── Escritura ────────────────────────────────────────────────

  async crear(dto: CrearTesisDto) {
    const estudiante = await this.usuarios.buscarPorId(dto.estudianteId);
    if (!estudiante || estudiante.rol !== 'universitario') {
      throw new ErrorSolicitudInvalida('El estudiante no existe o no tiene rol universitario');
    }
    if (await this.tesis.existePorEstudiante(estudiante.id)) {
      throw new ErrorConflicto('Este estudiante ya tiene una tesis registrada');
    }

    const asignaciones = dto.tutores ?? [];
    await this.verificarAsignacionesValidas(asignaciones);

    try {
      const id = await this.tesis.transaccion(async (tx) => {
        const tesis = await tx.crear({
          titulo: dto.titulo.trim(),
          linea: dto.linea.trim(),
          modalidad: dto.modalidad,
          periodo: dto.periodo,
          estudianteId: estudiante.id,
        });
        for (const asignacion of asignaciones) {
          if (asignacion.rol === 'asesor') await this.bloquearYComprobarCupo(tx, asignacion.tutorId);
          await tx.agregarTutor(tesis.id, asignacion.tutorId, asignacion.rol);
        }

        // Tutores reservados antes de que el estudiante tuviera tesis: ahora pasan a la tesis.
        await this.trasladarReservados(
          tx,
          tesis.id,
          estudiante.id,
          new Set(asignaciones.map((asignacion) => asignacion.tutorId)),
          asignaciones.some((asignacion) => asignacion.rol === 'asesor'),
        );

        return tesis.id;
      });
      return aVista(await this.cargar(id));
    } catch (error) {
      if (esViolacionUnica(error)) throw new ErrorConflicto('Este estudiante ya tiene una tesis registrada');
      throw error;
    }
  }

  /**
   * El estudiante registra su tema y con eso nace su proyecto de grado. Con asesor (reservado por
   * coordinación) queda a la espera de su aprobación; sin asesor se aprueba solo y ya puede
   * entregar el perfil.
   */
  async registrarTema(usuario: Usuario, dto: RegistrarTemaDto) {
    if (await this.tesis.existePorEstudiante(usuario.id)) {
      throw new ErrorConflicto('Ya registraste tu tema');
    }
    const periodo = (await this.tesis.periodoVigente()) ?? periodoPorFecha(new Date());

    try {
      const id = await this.tesis.transaccion(async (tx) => {
        const tesis = await tx.crear({
          titulo: dto.titulo.trim(),
          descripcion: dto.descripcion.trim(),
          linea: dto.linea.trim(),
          modalidad: dto.modalidad,
          periodo,
          estudianteId: usuario.id,
        });
        const tieneAsesor = await this.trasladarReservados(tx, tesis.id, usuario.id, new Set());
        if (!tieneAsesor) {
          tesis.estado = 'tema_aprobado';
          await tx.guardar(tesis);
        }
        return tesis.id;
      });
      return aVista(await this.cargar(id));
    } catch (error) {
      if (esViolacionUnica(error)) throw new ErrorConflicto('Ya registraste tu tema');
      throw error;
    }
  }

  /** El estudiante corrige su tema mientras no esté aprobado; al corregirlo vuelve a quedar en revisión. */
  async actualizarTema(usuario: Usuario, dto: ActualizarTemaDto) {
    const tesis = await this.tesis.buscarPorEstudiante(usuario.id);
    if (!tesis) throw new ErrorNoEncontrado('Aún no registraste tu tema');
    if (!['propuesta', 'observada'].includes(tesis.estado)) {
      throw new ErrorConflicto('El tema ya fue aprobado y no se puede modificar');
    }
    if (dto.titulo !== undefined) tesis.titulo = dto.titulo.trim();
    if (dto.descripcion !== undefined) tesis.descripcion = dto.descripcion.trim();
    if (dto.linea !== undefined) tesis.linea = dto.linea.trim();
    if (dto.modalidad !== undefined) tesis.modalidad = dto.modalidad;
    if (tesis.estado === 'observada') {
      tesis.estado = 'propuesta';
      tesis.observacionTema = '';
    }
    await this.tesis.guardar(tesis);
    return aVista(await this.cargar(tesis.id));
  }

  /** El asesor principal (o coordinación) aprueba u observa el tema propuesto. */
  async dictaminarTema(usuario: Usuario, id: string, dto: DictamenTemaDto) {
    const tesis = await this.cargar(id);
    const esAsesor = tesis.tutores.some((vinculo) => vinculo.tutorId === usuario.id && vinculo.rol === 'asesor');
    if (usuario.rol !== 'administrador' && !esAsesor) {
      throw new ErrorProhibido('Solo el asesor de la tesis puede dictaminar el tema');
    }
    if (tesis.estado !== 'propuesta') throw new ErrorConflicto('El tema no está pendiente de revisión');
    if (dto.decision === 'observado' && !dto.comentario?.trim()) {
      throw new ErrorSolicitudInvalida('Indica qué debe corregir el estudiante');
    }
    if (dto.decision === 'aprobado') {
      tesis.estado = 'tema_aprobado';
      tesis.observacionTema = '';
    } else {
      tesis.estado = 'observada';
      tesis.observacionTema = dto.comentario!.trim();
    }
    await this.tesis.guardar(tesis);
    return aVista(await this.cargar(id));
  }

  /**
   * Pasa a la tesis los tutores que coordinación reservó para el estudiante antes de que tuviera
   * tesis. Devuelve si la tesis queda con asesor.
   */
  private async trasladarReservados(
    tx: TesisRepository,
    tesisId: string,
    estudianteId: string,
    yaIncluidos: Set<string>,
    yaTieneAsesor = false,
  ) {
    const preasignados = await tx.listarReservados(estudianteId);
    let tieneAsesor = yaTieneAsesor;
    for (const pre of preasignados) {
      if (yaIncluidos.has(pre.tutorId) || (pre.rol === 'asesor' && yaTieneAsesor)) continue;
      if (pre.rol === 'asesor') {
        await this.bloquearYComprobarCupo(tx, pre.tutorId, undefined, estudianteId);
        tieneAsesor = true;
      }
      await tx.agregarTutor(tesisId, pre.tutorId, pre.rol);
    }
    if (preasignados.length) await tx.eliminarReservados(estudianteId);
    return tieneAsesor;
  }

  /**
   * Coordinación (administrador) edita cualquier campo. El asesor de la tesis solo puede
   * mover el estado dentro de `ESTADOS_ASESOR`.
   */
  async actualizar(usuario: Usuario, id: string, dto: ActualizarTesisDto) {
    const tesis = await this.cargar(id);

    if (usuario.rol !== 'administrador') {
      const esAsesor = tesis.tutores.some(
        (vinculo) => vinculo.tutorId === usuario.id && vinculo.rol === 'asesor',
      );
      if (!esAsesor) throw new ErrorProhibido('Solo el asesor de la tesis puede actualizarla');

      if (dto.estado && ESTADOS_POST_JURADO.includes(tesis.estado)) {
        throw new ErrorProhibido('La tesis ya pasó a jurado: el estado lo decide coordinación');
      }

      const { estado, ...otros } = dto;
      if (Object.values(otros).some((valor) => valor !== undefined)) {
        throw new ErrorProhibido('El asesor solo puede cambiar el estado de la tesis');
      }
      // El asesor principal aprueba el tema; el resto de estados los fija coordinación.
      if (estado === 'tema_aprobado') {
        if (!['propuesta', 'observada'].includes(tesis.estado)) {
          throw new ErrorProhibido('El tema solo se aprueba desde una propuesta u observación');
        }
      } else if (estado && !ESTADOS_ASESOR.includes(estado)) {
        throw new ErrorProhibido(`El asesor solo puede fijar: ${ESTADOS_ASESOR.join(', ')}, tema_aprobado`);
      }
    }

    const { titulo, linea, modalidad, estado } = dto;
    if (titulo !== undefined) tesis.titulo = titulo.trim();
    if (linea !== undefined) tesis.linea = linea.trim();
    if (modalidad !== undefined) tesis.modalidad = modalidad;
    if (estado !== undefined) tesis.estado = estado;
    await this.tesis.guardar(tesis);
    return aVista(await this.cargar(id));
  }

  async asignarTutor(tesisId: string, tutorId: string, rol: RolTutor) {
    await this.cargar(tesisId);
    await this.verificarAsignacionesValidas([{ tutorId, rol }]);

    try {
      await this.tesis.transaccion(async (tx) => {
        if (rol === 'asesor') await this.bloquearYComprobarCupo(tx, tutorId, tesisId);
        await tx.fijarTutor(tesisId, tutorId, rol);
      });
    } catch (error) {
      if (esViolacionUnica(error)) throw new ErrorConflicto('La tesis ya tiene un asesor');
      throw error;
    }
    return aVista(await this.cargar(tesisId));
  }

  /**
   * Cambia el asesor de una tesis en una sola transacción: respeta el cupo del nuevo docente y,
   * si algo falla, la tesis conserva a su asesor actual.
   */
  async reasignarAsesor(tesisId: string, nuevoAsesorId: string) {
    await this.cargar(tesisId);
    await this.verificarAsignacionesValidas([{ tutorId: nuevoAsesorId, rol: 'asesor' }]);

    await this.tesis.transaccion(async (tx) => {
      const tutores = await tx.listarTutores(tesisId);
      const actual = tutores.find((t) => t.rol === 'asesor');
      if (actual?.tutorId === nuevoAsesorId) {
        throw new ErrorConflicto('Ese docente ya es el asesor de la tesis');
      }
      if (tutores.some((t) => t.tutorId === nuevoAsesorId)) {
        throw new ErrorConflicto('Ese docente ya integra la tesis con otro rol: quítalo antes de nombrarlo asesor');
      }
      await this.bloquearYComprobarCupo(tx, nuevoAsesorId, tesisId);
      if (actual) await tx.quitarTutor(tesisId, actual.tutorId);
      await tx.fijarTutor(tesisId, nuevoAsesorId, 'asesor');
    });
    return aVista(await this.cargar(tesisId));
  }

  async quitarTutor(tesisId: string, tutorId: string) {
    if (!(await this.tesis.quitarTutor(tesisId, tutorId))) {
      throw new ErrorNoEncontrado('Ese tutor no está asignado a la tesis');
    }
  }

  /** Tutores de un estudiante: los de su tesis si ya existe, o los reservados si aún no. */
  async tutoresDeEstudiante(estudianteId: string) {
    const tesis = await this.tesis.buscarPorEstudianteSimple(estudianteId);
    const filas = tesis ? await this.tesis.listarTutores(tesis.id) : await this.tesis.listarReservados(estudianteId, true);
    const orden = (rol: RolTutor) => ROLES_TUTOR.indexOf(rol);
    return filas
      .sort((a, b) => orden(a.rol) - orden(b.rol))
      .map((fila) => ({
        id: fila.tutor.id,
        nombre: fila.tutor.nombre,
        correo: fila.tutor.correo,
        area: fila.tutor.area,
        rol: fila.rol,
      }));
  }

  /**
   * Asigna un tutor a un estudiante. Si ya tiene tesis se asigna a la tesis; si no,
   * queda reservado hasta que registre su tesis.
   */
  async asignarTutorAEstudiante(estudianteId: string, tutorId: string, rol: RolTutor) {
    const estudiante = await this.usuarios.buscarPorId(estudianteId);
    if (!estudiante || estudiante.rol !== 'universitario') {
      throw new ErrorSolicitudInvalida('El estudiante no existe o no tiene rol universitario');
    }

    const tesis = await this.tesis.buscarPorEstudianteSimple(estudianteId);
    if (tesis) {
      await this.asignarTutor(tesis.id, tutorId, rol);
      return this.tutoresDeEstudiante(estudianteId);
    }

    await this.verificarAsignacionesValidas([{ tutorId, rol }]);

    try {
      await this.tesis.transaccion(async (tx) => {
        if (rol === 'asesor') {
          await this.bloquearYComprobarCupo(tx, tutorId, undefined, estudianteId);
          await tx.eliminarReservados(estudianteId, 'asesor');
        }
        await tx.fijarReservado(estudianteId, tutorId, rol);
      });
    } catch (error) {
      if (esViolacionUnica(error)) throw new ErrorConflicto('El estudiante ya tiene un asesor');
      throw error;
    }

    return this.tutoresDeEstudiante(estudianteId);
  }

  async quitarTutorAEstudiante(estudianteId: string, tutorId: string) {
    if (!(await this.tesis.quitarReservado(estudianteId, tutorId))) {
      throw new ErrorNoEncontrado('Ese tutor no está asignado al estudiante');
    }
  }

  /**
   * Comprueba el cupo del asesor. Toma un candado por docente durante la transacción, para que
   * dos asignaciones simultáneas no superen el cupo.
   */
  private async bloquearYComprobarCupo(
    tx: TesisRepository,
    tutorId: string,
    tesisExcluidaId?: string,
    estudianteExcluidoId?: string,
  ) {
    await tx.bloquearAsesor(tutorId);
    const capacidad = this.config.ADVISOR_CAPACITY;
    if ((await tx.contarCargaAsesor(tutorId, tesisExcluidaId, estudianteExcluidoId)) >= capacidad) {
      throw new ErrorConflicto(`Este docente ya asesora el máximo de ${capacidad} tesis`);
    }
  }

  /** Carga de cada docente activo como asesor, con su cupo. */
  async cargaAsesores() {
    const capacidad = this.config.ADVISOR_CAPACITY;
    const filas = await this.tesis.cargaDeAsesores();
    return {
      capacidad,
      datos: filas.map((fila) => {
        const carga = fila.carga + fila.reservadas;
        return {
          id: fila.id,
          nombre: fila.nombre,
          area: fila.area,
          carga,
          capacidad,
          lleno: carga >= capacidad,
        };
      }),
    };
  }

  /** Cada tutor debe ser un docente activo, sin repetirse, y como máximo un asesor. */
  private async verificarAsignacionesValidas(asignaciones: AsignacionTutorDto[]) {
    if (!asignaciones.length) return;

    const ids = asignaciones.map((asignacion) => asignacion.tutorId);
    if (new Set(ids).size !== ids.length) throw new ErrorSolicitudInvalida('Hay tutores repetidos');
    if (asignaciones.filter((asignacion) => asignacion.rol === 'asesor').length > 1) {
      throw new ErrorSolicitudInvalida('Solo puede haber un asesor');
    }

    const encontrados = await this.usuarios.buscarPorIds(ids);
    for (const id of ids) {
      const tutor = encontrados.find((usuario) => usuario.id === id);
      if (!tutor || !tieneRol(tutor, 'docente') || !tutor.activo) {
        throw new ErrorSolicitudInvalida(`El usuario ${id} no es un docente activo`);
      }
    }
  }
}
