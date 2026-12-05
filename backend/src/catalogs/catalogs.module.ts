import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Tesis } from '../theses/thesis.entity.js';
import { PeriodoAcademico } from './academic-period.entity.js';
import { CatalogosController } from './catalogs.controller.js';
import { CatalogosService } from './catalogs.service.js';
import { LineaInvestigacion } from './research-line.entity.js';

@Module({
  imports: [TypeOrmModule.forFeature([LineaInvestigacion, PeriodoAcademico, Tesis])],
  controllers: [CatalogosController],
  providers: [CatalogosService],
})
export class CatalogosModule {}
