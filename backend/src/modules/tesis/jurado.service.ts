import { BadRequestError, ConflictError, NotFoundError } from '../../core/http/errors.js';
import type { RolJurado } from './constantes.js';
import type { User } from '../usuarios/usuario.entity.js';
import type { UsuariosRepository } from '../usuarios/usuarios.repository.js';
import type { DesignarJuradoDto } from './dto/tesis.dto.js';
import type { TesisRepository } from './tesis.repository.js';
import type { TesisService } from './tesis.service.js';

/** El jurado solo se puede designar (o rehacer) mientras el informe está en revisión o ya con jurado. */
const DESIGNABLES = ['en_revision', 'jurado'];

/** Designación y retiro del jurado de una tesis. */
export class JuradoService {
  constructor(
    private readonly tesis: TesisRepository,
    private readonly usuarios: UsuariosRepository,
    private readonly servicioTesis: TesisService,
  ) {}

  /**
   * Designa (o reemplaza) el jurado de una tesis: presidente, secretario y vocal, tres personas
   * distintas que no sean tutores de esa tesis. La tesis pasa al estado «jurado».
   */
  async designar(administrador: User, tesisId: string, dto: DesignarJuradoDto) {
    if (!(await this.tesis.existePorId(tesisId))) throw new NotFoundError('Tesis no encontrada');

    const miembros: [RolJurado, string][] = [
      ['presidente', dto.presidentId],
      ['secretario', dto.secretaryId],
      ['vocal', dto.vocalId],
    ];
    const ids = miembros.map(([, id]) => id);
    if (new Set(ids).size !== ids.length) {
      throw new BadRequestError('El presidente, el secretario y el vocal deben ser personas distintas');
    }

    const encontrados = await this.usuarios.findBy(ids.map((id) => ({ id })));
    for (const id of ids) {
      const usuario = encontrados.find((u) => u.id === id);
      if (!usuario || !usuario.active || !['docente', 'jurado'].includes(usuario.role)) {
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
        throw new ConflictError('El jurado solo se designa cuando el informe está en revisión');
      }

      await tx.reemplazarJurado(tesisId, miembros);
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
