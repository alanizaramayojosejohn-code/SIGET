import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Tesis } from '../theses/thesis.entity.js';
import { TesisModule } from '../theses/theses.module.js';
import { DefenseScore } from './defense-score.entity.js';
import { MiembroJurado } from '../theses/jury-member.entity.js';
import { Defense } from './defense.entity.js';
import { DefensesController } from './defenses.controller.js';
import { DefensesService } from './defenses.service.js';

@Module({
  imports: [TypeOrmModule.forFeature([Defense, DefenseScore, MiembroJurado, Tesis]), TesisModule],
  controllers: [DefensesController],
  providers: [DefensesService],
  exports: [DefensesService],
})
export class DefensesModule {}
