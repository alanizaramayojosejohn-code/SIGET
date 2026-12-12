import type { AppConfig } from '../../config/env.js';
import { BadRequestError, ConflictError, ForbiddenError, NotFoundError } from '../../core/http/errors.js';
import type { Tesis } from './tesis.entity.js';
import type { User } from '../usuarios/usuario.entity.js';
import type { UsuariosRepository } from '../usuarios/usuarios.repository.js';
import { ESTADOS_ASESOR, ESTADOS_POST_JURADO, ROLES_TUTOR, type RolTutor } from './constantes.js';
import type { ActualizarTesisDto, AsignacionTutorDto, ConsultaTesis, CrearTesisDto } from './dto/tesis.dto.js';
import { aVista } from './tesis.mapper.js';
import type { TesisRepository } from './tesis.repository.js';

const VIOLACION_UNICA_POSTGRES = '23505';
const esViolacionUnica = (error: unknown) => (error as { code?: string }).code === VIOLACION_UNICA_POSTGRES;

/** Lógica de tesis: listado por rol, alta, edición, tutores y carga de asesores. */
export class TesisService {
  constructor(
    private readonly tesis: TesisRepository,
    private readonly usuarios: UsuariosRepository,
    private readonly config: AppConfig,
  ) {}

  // ── Lectura ──────────────────────────────────────────────────

  /** Lista paginada, limitada a lo que el usuario puede ver según su rol. */
  async listar(usuario: User, consulta: ConsultaTesis) {
    const [filas, total] = await this.tesis.listarVisibles(usuario, consulta);

    return { data: filas.map(aVista), total, page: consulta.pagina, limit: consulta.limite };
  }

  async miTesis(usuario: User) {
    const tesis = await this.tesis.buscarPorEstudiante(usuario.id);
    if (!tesis) throw new NotFoundError('Aún no tienes una tesis registrada');
    return aVista(tesis);
  }

  async obtener(usuario: User, id: string) {
    const tesis = await this.cargar(id);
    this.verificarPuedeVer(usuario, tesis);
    return aVista(tesis);
  }

  /** Carga la tesis comprobando que el usuario tiene acceso a ella (404 si no existe, 403 si no es suya). */
  async acceder(usuario: User, id: string): Promise<Tesis> {
    const tesis = await this.cargar(id);
    this.verificarPuedeVer(usuario, tesis);
    return tesis;
  }

  private async cargar(id: string) {
    const tesis = await this.tesis.buscarPorId(id);
    if (!tesis) throw new NotFoundError('Tesis no encontrada');
    return tesis;
  }

  private verificarPuedeVer(usuario: User, tesis: Tesis) {
    const permitido =
      usuario.role === 'administrador' ||
      (usuario.role === 'universitario' && tesis.estudianteId === usuario.id) ||
      (['docente', 'jurado'].includes(usuario.role) &&
        tesis.jurado.some((vinculo) => vinculo.juradoId === usuario.id)) ||
      (usuario.role === 'docente' && tesis.tutores.some((vinculo) => vinculo.tutorId === usuario.id));
    if (!permitido) throw new ForbiddenError('No tienes acceso a esta tesis');
  }

  // ── Escritura ────────────────────────────────────────────────

  async crear(dto: CrearTesisDto) {
    const estudiante = await this.usuarios.findOneBy({ id: dto.studentId });
    if (!estudiante || estudiante.role !== 'universitario') {
      throw new BadRequestError('El estudiante no existe o no tiene rol universitario');
    }
    if (await this.tesis.existePorEstudiante(estudiante.id)) {
      throw new ConflictError('Este estudiante ya tiene una tesis registrada');
    }

    const asignaciones = dto.tutors ?? [];
    await this.verificarAsignacionesValidas(asignaciones);

    try {
      const id = await this.tesis.transaccion(async (tx) => {
        const tesis = await tx.crear({
          titulo: dto.title.trim(),
          linea: dto.line.trim(),
          modalidad: dto.modality,
          periodo: dto.period,
          estudianteId: estudiante.id,
        });
        for (const asignacion of asignaciones) {
          if (asignacion.role === 'asesor') await this.bloquearYComprobarCupo(tx, asignacion.tutorId);
          await tx.agregarTutor(tesis.id, asignacion.tutorId, asignacion.role);
        }

        // Tutores reservados antes de que el estudiante tuviera tesis: ahora pasan a la tesis.
        const preasignados = await tx.listarReservados(estudiante.id);
        const yaIncluidos = new Set(asignaciones.map((asignacion) => asignacion.tutorId));
        const tieneAsesor = asignaciones.some((asignacion) => asignacion.role === 'asesor');
        for (const pre of preasignados) {
          if (yaIncluidos.has(pre.tutorId) || (pre.rol === 'asesor' && tieneAsesor)) continue;
          if (pre.rol === 'asesor') {
            await this.bloquearYComprobarCupo(tx, pre.tutorId, undefined, estudiante.id);
          }
          await tx.agregarTutor(tesis.id, pre.tutorId, pre.rol);
        }
        if (preasignados.length) await tx.eliminarReservados(estudiante.id);

        return tesis.id;
      });
      return aVista(await this.cargar(id));
    } catch (error) {
      if (esViolacionUnica(error)) throw new ConflictError('Este estudiante ya tiene una tesis registrada');
      throw error;
    }
  }

  /**
   * Coordinación (administrador) edita cualquier campo. El asesor de la tesis solo puede
   * mover el estado dentro de `ESTADOS_ASESOR`.
   */
  async actualizar(usuario: User, id: string, dto: ActualizarTesisDto) {
    const tesis = await this.cargar(id);

    if (usuario.role !== 'administrador') {
      const esAsesor = tesis.tutores.some(
        (vinculo) => vinculo.tutorId === usuario.id && vinculo.rol === 'asesor',
      );
      if (!esAsesor) throw new ForbiddenError('Solo el asesor de la tesis puede actualizarla');

      if (dto.estado && ESTADOS_POST_JURADO.includes(tesis.estado)) {
        throw new ForbiddenError('La tesis ya pasó a jurado: el estado lo decide coordinación');
      }

      const { estado, ...otros } = dto;
      if (Object.values(otros).some((valor) => valor !== undefined)) {
        throw new ForbiddenError('El asesor solo puede cambiar el estado de la tesis');
      }
      // El asesor principal aprueba el tema; el resto de estados los fija coordinación.
      if (estado === 'tema_aprobado') {
        if (!['propuesta', 'observada'].includes(tesis.estado)) {
          throw new ForbiddenError('El tema solo se aprueba desde una propuesta u observación');
        }
      } else if (estado && !ESTADOS_ASESOR.includes(estado)) {
        throw new ForbiddenError(`El asesor solo puede fijar: ${ESTADOS_ASESOR.join(', ')}, tema_aprobado`);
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
    await this.verificarAsignacionesValidas([{ tutorId, role: rol }]);

    try {
      await this.tesis.transaccion(async (tx) => {
        if (rol === 'asesor') await this.bloquearYComprobarCupo(tx, tutorId, tesisId);
        await tx.fijarTutor(tesisId, tutorId, rol);
      });
    } catch (error) {
      if (esViolacionUnica(error)) throw new ConflictError('La tesis ya tiene un asesor');
      throw error;
    }
    return aVista(await this.cargar(tesisId));
  }

  async quitarTutor(tesisId: string, tutorId: string) {
    if (!(await this.tesis.quitarTutor(tesisId, tutorId))) {
      throw new NotFoundError('Ese tutor no está asignado a la tesis');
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
        nombre: fila.tutor.name,
        correo: fila.tutor.email,
        area: fila.tutor.area,
        rol: fila.rol,
      }));
  }

  /**
   * Asigna un tutor a un estudiante. Si ya tiene tesis se asigna a la tesis; si no,
   * queda reservado hasta que registre su tesis.
   */
  async asignarTutorAEstudiante(estudianteId: string, tutorId: string, rol: RolTutor) {
    const estudiante = await this.usuarios.findOneBy({ id: estudianteId });
    if (!estudiante || estudiante.role !== 'universitario') {
      throw new BadRequestError('El estudiante no existe o no tiene rol universitario');
    }

    const tesis = await this.tesis.buscarPorEstudianteSimple(estudianteId);
    if (tesis) {
      await this.asignarTutor(tesis.id, tutorId, rol);
      return this.tutoresDeEstudiante(estudianteId);
    }

    await this.verificarAsignacionesValidas([{ tutorId, role: rol }]);

    try {
      await this.tesis.transaccion(async (tx) => {
        if (rol === 'asesor') {
          await this.bloquearYComprobarCupo(tx, tutorId, undefined, estudianteId);
          await tx.eliminarReservados(estudianteId, 'asesor');
        }
        await tx.fijarReservado(estudianteId, tutorId, rol);
      });
    } catch (error) {
      if (esViolacionUnica(error)) throw new ConflictError('El estudiante ya tiene un asesor');
      throw error;
    }

    return this.tutoresDeEstudiante(estudianteId);
  }

  async quitarTutorAEstudiante(estudianteId: string, tutorId: string) {
    if (!(await this.tesis.quitarReservado(estudianteId, tutorId))) {
      throw new NotFoundError('Ese tutor no está asignado al estudiante');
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
      throw new ConflictError(`Este docente ya asesora el máximo de ${capacidad} tesis`);
    }
  }

  /** Carga de cada docente activo como asesor, con su cupo. */
  async cargaAsesores() {
    const capacidad = this.config.ADVISOR_CAPACITY;
    const filas = await this.tesis.cargaDeAsesores();
    return {
      capacidad,
      datos: filas.map((fila) => {
        const carga = fila.load + fila.reserved;
        return {
          id: fila.id,
          nombre: fila.name,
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
    if (new Set(ids).size !== ids.length) throw new BadRequestError('Hay tutores repetidos');
    if (asignaciones.filter((asignacion) => asignacion.role === 'asesor').length > 1) {
      throw new BadRequestError('Solo puede haber un asesor');
    }

    const encontrados = await this.usuarios.findBy(ids.map((id) => ({ id })));
    for (const id of ids) {
      const tutor = encontrados.find((usuario) => usuario.id === id);
      if (!tutor || tutor.role !== 'docente' || !tutor.active) {
        throw new BadRequestError(`El usuario ${id} no es un docente activo`);
      }
    }
  }
}
