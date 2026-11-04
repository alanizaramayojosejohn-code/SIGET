import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ThesisReport } from '../reports/thesis-report.entity.js';
import { JuryMember } from '../theses/jury-member.entity.js';
import { Thesis } from '../theses/thesis.entity.js';
import { ThesesModule } from '../theses/theses.module.js';
import { EvaluationObservation } from './evaluation-observation.entity.js';
import { Evaluation } from './evaluation.entity.js';
import { EvaluationsController } from './evaluations.controller.js';
import { EvaluationsService } from './evaluations.service.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([Evaluation, EvaluationObservation, JuryMember, ThesisReport, Thesis]),
    ThesesModule,
  ],
  controllers: [EvaluationsController],
  providers: [EvaluationsService],
})
export class EvaluationsModule {}
