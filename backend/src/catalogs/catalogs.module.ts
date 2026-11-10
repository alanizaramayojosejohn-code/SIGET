import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Thesis } from '../theses/thesis.entity.js';
import { AcademicPeriod } from './academic-period.entity.js';
import { CatalogsController } from './catalogs.controller.js';
import { CatalogsService } from './catalogs.service.js';
import { ResearchLine } from './research-line.entity.js';

@Module({
  imports: [TypeOrmModule.forFeature([ResearchLine, AcademicPeriod, Thesis])],
  controllers: [CatalogsController],
  providers: [CatalogsService],
})
export class CatalogsModule {}
