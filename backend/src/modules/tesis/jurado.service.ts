import { BadRequestError, ConflictError, NotFoundError } from '../../core/http/errors.js';
import { tieneRol } from '../usuarios/rol-usuario.js';
import type { User } from '../usuarios/usuario.entity.js';
import type { UsuariosRepository } from '../usuarios/usuarios.repository.js';
import type { DesignarJuradoDto } from './dto/tesis.dto.js';
import type { TesisRepository } from './tesis.repository.js';
import type { TesisService } from './tesis.service.js';

/** El tribunal solo se designa (o se reemplaza) mientras el documento está en revisión o ya con el tribunal. */
const DESIGNABLES = ['en_revision', 'jurado'];

/** Designación y retiro del jurado de una tesis. */
export class JuradoService {
  constructor(
    private readonly tesis: TesisRepository,
    private readonly usuarios: UsuariosRepository,
    private readonly servicioTesis: TesisService,
  ) {}

  /**
   * Designa (o reemplaza) el tribunal de una tesis: tres personas distintas, sin cargos, que no
   * sean tutores de esa tesis. La tesis pasa al estado «jurado».
   */
  async designar(administrador: User, tesisId: string, dto: DesignarJuradoDto) {
    if (!(await this.tesis.existePorId(tesisId))) throw new NotFoundError('Tesis no encontrada');

    const ids = dto.memberIds;
    if (new Set(ids).size !== ids.length) {
      throw new BadRequestError('Los tres miembros del tribunal deben ser personas distintas');
    }

    const encontrados = await this.usuarios.buscarPorIds(ids);
    for (const id of ids) {
      const usuario = encontrados.find((u) => u.id === id);
      if (!usuario || !usuario.active || !tieneRol(usuario, 'docente', 'jurado')) {
        throw new BadRequestError(`El usuario ${id} no es un docente o jurado activo`);
      }
    }
    if (await this.tesis.hayTutoresEntre(tesisId, ids)) {
      throw new BadRequestError('Un tutor de la tesis no puede ser parte de su jurado');
    }

    await this.tesis.transaccion(async (tx) => {
      // Bloquea la tesis: dos designaciones simultáneas no se mezclan.
      const tesis = await tx.bloquearTesis(tesisId);
      if (!tesis) throw new NotFoundError('Tesis no encontrada');
      if (!DESIGNABLES.includes(tesis.estado)) {
        throw new ConflictError('El tribunal solo se designa cuando el perfil está en revisión');
      }

      await tx.reemplazarJurado(tesisId, ids);
      tesis.estado = 'jurado';
      await tx.guardar(tesis);
    });

    return this.servicioTesis.obtener(administrador, tesisId);
  }

  /** Quita el jurado y devuelve la tesis a «en revisión». Solo antes de la defensa. */
  async quitar(tesisId: string) {
    await this.tesis.transaccion(async (tx) => {
      const tesis = await tx.bloquearTesis(tesisId);
      if (!tesis) throw new NotFoundError('Tesis no encontrada');
      if (!(await tx.hayJurado(tesisId))) {
        throw new NotFoundError('La tesis no tiene jurado');
      }
      if (tesis.estado !== 'jurado') {
        throw new ConflictError('La tesis ya avanzó de etapa: no se puede quitar el jurado');
      }

      await tx.quitarJurado(tesisId);
      tesis.estado = 'en_revision';
      await tx.guardar(tesis);
    });
  }
}
