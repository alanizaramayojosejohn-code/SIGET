import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { StorageModule } from '../storage/storage.module.js';
import { Thesis } from '../theses/thesis.entity.js';
import { ThesesModule } from '../theses/theses.module.js';
import { ReportsController } from './reports.controller.js';
import { ReportsService } from './reports.service.js';
import { ThesisReport } from './thesis-report.entity.js';

@Module({
  imports: [TypeOrmModule.forFeature([ThesisReport, Thesis]), StorageModule, ThesesModule],
  controllers: [ReportsController],
  providers: [ReportsService],
  exports: [ReportsService],
})
export class ReportsModule {}
