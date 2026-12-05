import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { User } from '../users/user.entity.js';
import type { DesignarJuradoDto } from './dto/thesis.dto.js';
import { MiembroJurado } from './jury-member.entity.js';
import type { RolJurado } from './thesis.constants.js';
import { TesisTutor } from './thesis-tutor.entity.js';
import { Tesis } from './thesis.entity.js';
import { TesisService } from './theses.service.js';

/** El jurado solo se puede designar (o rehacer) mientras el informe está en revisión o ya con jurado. */
const DESIGNABLE = ['en_revision', 'jurado'];

@Injectable()
export class JuradoService {
  constructor(
    @InjectRepository(Tesis) private readonly theses: Repository<Tesis>,
    @InjectRepository(User) private readonly users: Repository<User>,
    @InjectRepository(TesisTutor) private readonly tutors: Repository<TesisTutor>,
    private readonly db: DataSource,
    private readonly thesesService: TesisService,
  ) {}

  /**
   * Designa (o reemplaza) el jurado de una tesis: presidente, secretario y vocal, tres personas
   * distintas que no sean tutores de esa tesis. La tesis pasa al estado «jurado».
   */
  async designar(admin: User, thesisId: string, dto: DesignarJuradoDto) {
    if (!(await this.theses.existsBy({ id: thesisId }))) throw new NotFoundException('Tesis no encontrada');

    const members: [RolJurado, string][] = [
      ['presidente', dto.presidenteId],
      ['secretario', dto.secretarioId],
      ['vocal', dto.vocalId],
    ];
    const ids = members.map(([, id]) => id);
    if (new Set(ids).size !== ids.length) {
      throw new BadRequestException('El presidente, el secretario y el vocal deben ser personas distintas');
    }

    const found = await this.users.findBy(ids.map((id) => ({ id })));
    for (const id of ids) {
      const user = found.find((u) => u.id === id);
      if (!user || !user.active || !['docente', 'jurado'].includes(user.role)) {
        throw new BadRequestException(`El usuario ${id} no es un docente o jurado activo`);
      }
    }
    if (await this.tutors.existsBy(ids.map((jurorId) => ({ tesisId: thesisId, tutorId: jurorId })))) {
      throw new BadRequestException('Un tutor de la tesis no puede ser parte de su jurado');
    }

    await this.db.transaction(async (tx) => {
      // Bloquea la tesis: dos designaciones simultáneas no se mezclan.
      const thesis = await tx.findOne(Tesis, { where: { id: thesisId }, lock: { mode: 'pessimistic_write' } });
      if (!thesis) throw new NotFoundException('Tesis no encontrada');
      if (!DESIGNABLE.includes(thesis.estado)) {
        throw new ConflictException('El jurado solo se designa cuando el informe está en revisión');
      }

      await tx.remove(await tx.findBy(MiembroJurado, { tesisId: thesisId }));
      for (const [rol, juradoId] of members) {
        await tx.save(tx.create(MiembroJurado, { tesisId: thesisId, juradoId, rol }));
      }
      thesis.estado = 'jurado';
      await tx.save(thesis);
    });

    return this.thesesService.obtener(admin, thesisId);
  }

  /** Quita el jurado y devuelve la tesis a «en revisión». Solo antes de la defensa. */
  async quitar(thesisId: string) {
    await this.db.transaction(async (tx) => {
      const thesis = await tx.findOne(Tesis, { where: { id: thesisId }, lock: { mode: 'pessimistic_write' } });
      if (!thesis) throw new NotFoundException('Tesis no encontrada');
      if (!(await tx.existsBy(MiembroJurado, { tesisId: thesisId }))) throw new NotFoundException('La tesis no tiene jurado');
      if (thesis.estado !== 'jurado') {
        throw new ConflictException('La tesis ya avanzó de etapa: no se puede quitar el jurado');
      }

      await tx.remove(await tx.findBy(MiembroJurado, { tesisId: thesisId }));
      thesis.estado = 'en_revision';
      await tx.save(thesis);
    });
  }
}
