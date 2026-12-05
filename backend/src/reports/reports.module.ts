import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { StorageModule } from '../storage/storage.module.js';
import { Tesis } from '../theses/thesis.entity.js';
import { TesisModule } from '../theses/theses.module.js';
import { ReportsController } from './reports.controller.js';
import { ReportsService } from './reports.service.js';
import { ThesisReport } from './thesis-report.entity.js';

@Module({
  imports: [TypeOrmModule.forFeature([ThesisReport, Tesis]), StorageModule, TesisModule],
  controllers: [ReportsController],
  providers: [ReportsService],
  exports: [ReportsService],
})
export class ReportsModule {}
