import { v7 as uuidv7 } from 'uuid';
import { ErrorSolicitudInvalida, ErrorConflicto, ErrorProhibido, ErrorNoEncontrado } from '../../core/http/errores.js';
import { registrador } from '../../core/registrador.js';
import type { TesisRepository } from '../tesis/tesis.repository.js';
import type { Usuario } from '../usuarios/usuario.entity.js';
import { AlmacenamientoArchivos } from '../almacenamiento/almacenamiento-archivos.js';
import { validarSubida } from '../almacenamiento/subidas.js';
import { MAX_MATERIALES, TIPOS_MATERIAL, TIPOS_MATERIAL_IMAGEN, type TipoMaterial } from './constantes.js';
import type { ActualizarAsignacionDto, ConsultaPagina, CrearAsignacionDto } from './dto/asignacion.dto.js';
import type { Asignacion } from './asignacion.entity.js';
import type { AsignacionesRepository } from './asignaciones.repository.js';
import type { Tarea } from './tarea.entity.js';
import { vistaAsignacion, vistaMaterial, vistaTarea } from './vistas.js';

/** Lógica de entregas: alta, edición, material de ayuda y borrado. */
export class AsignacionesService {
  constructor(
    private readonly repo: AsignacionesRepository,
    private readonly tesis: TesisRepository,
    private readonly almacenamiento: AlmacenamientoArchivos,
  ) {}

  async crear(usuario: Usuario, dto: CrearAsignacionDto) {
    const { titulo, descripcion, venceEn: fechaLimite, tesisIds: idsTesis } = dto;
    await this.asegurarPuedeAsignar(usuario, idsTesis);

    const id = await this.repo.transaccion(async (tx) => {
      const asignacion = await tx.crearAsignacion({
        titulo: titulo.trim(),
        descripcion: descripcion?.trim() ?? '',
        venceEn: new Date(fechaLimite),
        creadoPor: usuario.id,
      });
      for (const idTesis of idsTesis) await tx.crearTarea(asignacion.id, idTesis);
      return asignacion.id;
    });
    return this.obtener(usuario, id);
  }

  async listar(usuario: Usuario, consulta: ConsultaPagina) {
    const { pagina, limite } = consulta;
    const [filas, total] = await this.repo.listarAsignaciones(pagina, limite, usuario.rol === 'administrador' ? undefined : usuario.id);
    return { datos: filas.map(vistaAsignacion), total, pagina, limite };
  }

  async obtener(usuario: Usuario, id: string) {
    const asignacion = await this.cargar(usuario, id);
    return {
      ...vistaAsignacion(asignacion),
      tasks: asignacion.tareas.map((tarea) => {
        tarea.asignacion = asignacion; // para que la vista de la tarea conozca su entrega y creador
        return vistaTarea(tarea);
      }),
    };
  }

  async actualizar(usuario: Usuario, id: string, dto: ActualizarAsignacionDto) {
    const asignacion = await this.cargar(usuario, id);
    const { titulo, descripcion, venceEn: fechaLimite, tesisIds: idsTesis } = dto;

    let agregar: string[] = [];
    let quitar: Tarea[] = [];
    if (idsTesis) {
      const deseadas = new Set(idsTesis);
      const actuales = new Set(asignacion.tareas.map((tarea) => tarea.tesisId));
      agregar = idsTesis.filter((idTesis) => !actuales.has(idTesis));
      quitar = asignacion.tareas.filter((tarea) => !deseadas.has(tarea.tesisId));
      if (quitar.some((tarea) => tarea.avances.length > 0)) {
        throw new ErrorConflicto('No puedes quitar a un estudiante que ya subió avances');
      }
      await this.asegurarPuedeAsignar(usuario, agregar);
    }

    await this.repo.transaccion(async (tx) => {
      const cambios: Partial<Asignacion> = {};
      if (titulo !== undefined) cambios.titulo = titulo.trim();
      if (descripcion !== undefined) cambios.descripcion = descripcion.trim();
      if (fechaLimite !== undefined) cambios.venceEn = new Date(fechaLimite);
      if (Object.keys(cambios).length) await tx.actualizarAsignacion(id, cambios);

      if (quitar.length) await tx.quitarTareas(quitar);
      for (const idTesis of agregar) await tx.crearTarea(id, idTesis);
    });
    return this.obtener(usuario, id);
  }

  async eliminar(usuario: Usuario, id: string) {
    const asignacion = await this.cargar(usuario, id);
    // Los avances ya subidos se conservan: pertenecen al documento de etapa, no a la entrega.
    const claves = asignacion.materiales.map((material) => material.claveAlmacenamiento);

    await this.repo.eliminarAsignacion(asignacion);

    // El borrado de archivos es de mejor esfuerzo: un huérfano en disco no debe fallar la petición.
    await Promise.all(
      claves.map((clave) =>
        this.almacenamiento
          .eliminar(clave)
          .catch((error: unknown) => registrador.warn(`No se pudo borrar ${clave}: ${String(error)}`)),
      ),
    );
  }

  // ── Material de ayuda ────────────────────────────────────────

  async agregarMaterial(usuario: Usuario, id: string, archivo: Express.Multer.File | undefined) {
    const asignacion = await this.cargar(usuario, id);
    if (asignacion.materiales.length >= MAX_MATERIALES) {
      throw new ErrorConflicto(`Una entrega admite hasta ${MAX_MATERIALES} archivos de ayuda`);
    }

    const { nombreOriginal, extension, mime } = validarSubida(archivo, TIPOS_MATERIAL);
    const tipo: TipoMaterial = (TIPOS_MATERIAL_IMAGEN as readonly string[]).includes(extension)
      ? 'imagen'
      : 'documento';

    const clave = `materials/${id}/${uuidv7()}.${extension}`;
    await this.almacenamiento.guardar(clave, archivo!.buffer);
    try {
      const guardado = await this.repo.crearMaterial({
        asignacionId: id,
        nombreOriginal,
        claveAlmacenamiento: clave,
        tipoMime: mime,
        tamanoBytes: archivo!.size,
        tipo,
      });
      return vistaMaterial(guardado);
    } catch (error) {
      await this.almacenamiento.eliminar(clave); // no dejar archivos huérfanos si la base de datos lo rechazó
      throw error;
    }
  }

  async quitarMaterial(usuario: Usuario, id: string, idMaterial: string) {
    const asignacion = await this.cargar(usuario, id);
    const material = asignacion.materiales.find((m) => m.id === idMaterial);
    if (!material) throw new ErrorNoEncontrado('Archivo de ayuda no encontrado');

    await this.repo.quitarMaterial(material);
    await this.almacenamiento
      .eliminar(material.claveAlmacenamiento)
      .catch((error: unknown) => registrador.warn(`No se pudo borrar ${material.claveAlmacenamiento}: ${String(error)}`));
  }

  /** Carga la entrega con todo su detalle; solo su creador o un administrador. */
  private async cargar(usuario: Usuario, id: string) {
    const asignacion = await this.repo.buscarAsignacion(id);
    if (!asignacion) throw new ErrorNoEncontrado('Entrega no encontrada');
    if (usuario.rol !== 'administrador' && asignacion.creadoPor !== usuario.id) {
      throw new ErrorProhibido('Esta entrega la creó otro docente');
    }
    return asignacion;
  }

  /** Las tesis deben existir y, para un docente, ser tesis donde es tutor. */
  private async asegurarPuedeAsignar(usuario: Usuario, idsTesis: string[]) {
    if (!idsTesis.length) return;

    const encontradas = await this.tesis.contarPorIds(idsTesis);
    if (encontradas !== idsTesis.length) throw new ErrorSolicitudInvalida('Alguna de las tesis no existe');

    if (usuario.rol !== 'administrador') {
      const propias = await this.tesis.contarTutoriasEn(usuario.id, idsTesis);
      if (propias !== idsTesis.length) {
        throw new ErrorProhibido('Solo puedes asignar entregas a estudiantes que tutoras');
      }
    }
  }
}
