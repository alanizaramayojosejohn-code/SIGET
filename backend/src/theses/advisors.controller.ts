import { Controller, Get } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Roles } from '../auth/decorators.js';
import { TesisService } from './theses.service.js';

@ApiTags('Designaciones')
@ApiBearerAuth()
@Controller('advisors')
export class AsesoresController {
  constructor(private readonly theses: TesisService) {}

  @Get('load')
  @Roles('administrador')
  @ApiOperation({ summary: 'Carga de cada docente como asesor frente a su cupo (ADVISOR_CAPACITY)' })
  carga() {
    return this.theses.cargaAsesores();
  }
}
