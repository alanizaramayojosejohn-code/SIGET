import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Thesis } from '../theses/thesis.entity.js';
import { ThesesModule } from '../theses/theses.module.js';
import { DefenseScore } from './defense-score.entity.js';
import { JuryMember } from '../theses/jury-member.entity.js';
import { Defense } from './defense.entity.js';
import { DefensesController } from './defenses.controller.js';
import { DefensesService } from './defenses.service.js';

@Module({
  imports: [TypeOrmModule.forFeature([Defense, DefenseScore, JuryMember, Thesis]), ThesesModule],
  controllers: [DefensesController],
  providers: [DefensesService],
  exports: [DefensesService],
})
export class DefensesModule {}
