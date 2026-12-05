import { DataSource, Repository } from 'typeorm';
import { BadRequestError, ConflictError, NotFoundError } from '../../core/http/errors.js';
import { MiembroJurado } from '../../theses/jury-member.entity.js';
import { TesisTutor } from '../../theses/thesis-tutor.entity.js';
import { Tesis } from '../../theses/thesis.entity.js';
import type { RolJurado } from '../../theses/thesis.constants.js';
import type { User } from '../../users/user.entity.js';
import type { DesignarJuradoDto } from './dto/tesis.dto.js';
import type { TesisService } from './tesis.service.js';

/** El jurado solo se puede designar (o rehacer) mientras el informe está en revisión o ya con jurado. */
const DESIGNABLES = ['en_revision', 'jurado'];

/** Designación y retiro del jurado de una tesis. */
export class JuradoService {
  constructor(
    private readonly repositorioTesis: Repository<Tesis>,
    private readonly repositorioUsuarios: Repository<User>,
    private readonly repositorioTutores: Repository<TesisTutor>,
    private readonly db: DataSource,
    private readonly servicioTesis: TesisService,
  ) {}

  /**
   * Designa (o reemplaza) el jurado de una tesis: presidente, secretario y vocal, tres personas
   * distintas que no sean tutores de esa tesis. La tesis pasa al estado «jurado».
   */
  async designar(administrador: User, tesisId: string, dto: DesignarJuradoDto) {
    if (!(await this.repositorioTesis.existsBy({ id: tesisId }))) throw new NotFoundError('Tesis no encontrada');

    const miembros: [RolJurado, string][] = [
      ['presidente', dto.presidenteId],
      ['secretario', dto.secretarioId],
      ['vocal', dto.vocalId],
    ];
    const ids = miembros.map(([, id]) => id);
    if (new Set(ids).size !== ids.length) {
      throw new BadRequestError('El presidente, el secretario y el vocal deben ser personas distintas');
    }

    const encontrados = await this.repositorioUsuarios.findBy(ids.map((id) => ({ id })));
    for (const id of ids) {
      const usuario = encontrados.find((u) => u.id === id);
      if (!usuario || !usuario.active || !['docente', 'jurado'].includes(usuario.role)) {
        throw new BadRequestError(`El usuario ${id} no es un docente o jurado activo`);
      }
    }
    if (
      await this.repositorioTutores.existsBy(
        ids.map((juradoId) => ({ tesisId, tutorId: juradoId })),
      )
    ) {
      throw new BadRequestError('Un tutor de la tesis no puede ser parte de su jurado');
    }

    await this.db.transaction(async (tx) => {
      // Bloquea la tesis: dos designaciones simultáneas no se mezclan.
      const tesis = await tx.findOne(Tesis, { where: { id: tesisId }, lock: { mode: 'pessimistic_write' } });
      if (!tesis) throw new NotFoundError('Tesis no encontrada');
      if (!DESIGNABLES.includes(tesis.estado)) {
        throw new ConflictError('El jurado solo se designa cuando el informe está en revisión');
      }

      await tx.remove(await tx.findBy(MiembroJurado, { tesisId }));
      for (const [rol, juradoId] of miembros) {
        await tx.save(tx.create(MiembroJurado, { tesisId, juradoId, rol }));
      }
      tesis.estado = 'jurado';
      await tx.save(tesis);
    });

    return this.servicioTesis.obtener(administrador, tesisId);
  }

  /** Quita el jurado y devuelve la tesis a «en revisión». Solo antes de la defensa. */
  async quitar(tesisId: string) {
    await this.db.transaction(async (tx) => {
      const tesis = await tx.findOne(Tesis, { where: { id: tesisId }, lock: { mode: 'pessimistic_write' } });
      if (!tesis) throw new NotFoundError('Tesis no encontrada');
      if (!(await tx.existsBy(MiembroJurado, { tesisId }))) {
        throw new NotFoundError('La tesis no tiene jurado');
      }
      if (tesis.estado !== 'jurado') {
        throw new ConflictError('La tesis ya avanzó de etapa: no se puede quitar el jurado');
      }

      await tx.remove(await tx.findBy(MiembroJurado, { tesisId }));
      tesis.estado = 'en_revision';
      await tx.save(tesis);
    });
  }
}
