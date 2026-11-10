import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { User } from '../users/user.entity.js';
import type { DesignateJuryDto } from './dto/thesis.dto.js';
import { JuryMember } from './jury-member.entity.js';
import type { JuryRole } from './thesis.constants.js';
import { ThesisTutor } from './thesis-tutor.entity.js';
import { Thesis } from './thesis.entity.js';
import { ThesesService } from './theses.service.js';

/** El jurado solo se puede designar (o rehacer) mientras el informe está en revisión o ya con jurado. */
const DESIGNABLE = ['en_revision', 'jurado'];

@Injectable()
export class JuryService {
  constructor(
    @InjectRepository(Thesis) private readonly theses: Repository<Thesis>,
    @InjectRepository(User) private readonly users: Repository<User>,
    @InjectRepository(ThesisTutor) private readonly tutors: Repository<ThesisTutor>,
    private readonly db: DataSource,
    private readonly thesesService: ThesesService,
  ) {}

  /**
   * Designa (o reemplaza) el jurado de una tesis: presidente, secretario y vocal, tres personas
   * distintas que no sean tutores de esa tesis. La tesis pasa al estado «jurado».
   */
  async designate(admin: User, thesisId: string, dto: DesignateJuryDto) {
    if (!(await this.theses.existsBy({ id: thesisId }))) throw new NotFoundException('Tesis no encontrada');

    const members: [JuryRole, string][] = [
      ['presidente', dto.presidentId],
      ['secretario', dto.secretaryId],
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
    if (await this.tutors.existsBy(ids.map((jurorId) => ({ thesisId, tutorId: jurorId })))) {
      throw new BadRequestException('Un tutor de la tesis no puede ser parte de su jurado');
    }

    await this.db.transaction(async (tx) => {
      // Bloquea la tesis: dos designaciones simultáneas no se mezclan.
      const thesis = await tx.findOne(Thesis, { where: { id: thesisId }, lock: { mode: 'pessimistic_write' } });
      if (!thesis) throw new NotFoundException('Tesis no encontrada');
      if (!DESIGNABLE.includes(thesis.status)) {
        throw new ConflictException('El jurado solo se designa cuando el informe está en revisión');
      }

      await tx.remove(await tx.findBy(JuryMember, { thesisId }));
      for (const [role, jurorId] of members) {
        await tx.save(tx.create(JuryMember, { thesisId, jurorId, role }));
      }
      thesis.status = 'jurado';
      await tx.save(thesis);
    });

    return this.thesesService.get(admin, thesisId);
  }

  /** Quita el jurado y devuelve la tesis a «en revisión». Solo antes de la sustentación. */
  async clear(thesisId: string) {
    await this.db.transaction(async (tx) => {
      const thesis = await tx.findOne(Thesis, { where: { id: thesisId }, lock: { mode: 'pessimistic_write' } });
      if (!thesis) throw new NotFoundException('Tesis no encontrada');
      if (!(await tx.existsBy(JuryMember, { thesisId }))) throw new NotFoundException('La tesis no tiene jurado');
      if (thesis.status !== 'jurado') {
        throw new ConflictException('La tesis ya avanzó de etapa: no se puede quitar el jurado');
      }

      await tx.remove(await tx.findBy(JuryMember, { thesisId }));
      thesis.status = 'en_revision';
      await tx.save(thesis);
    });
  }
}
