import { Controller, Get } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Roles } from '../auth/decorators.js';
import { ThesesService } from './theses.service.js';

@ApiTags('Designaciones')
@ApiBearerAuth()
@Controller('advisors')
export class AdvisorsController {
  constructor(private readonly theses: ThesesService) {}

  @Get('load')
  @Roles('administrador')
  @ApiOperation({ summary: 'Carga de cada docente como asesor frente a su cupo (ADVISOR_CAPACITY)' })
  load() {
    return this.theses.advisorsLoad();
  }
}
