import { Controller, Get, Param, ParseUUIDPipe, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser, Roles } from '../auth/decorators.js';
import type { User } from '../users/user.entity.js';
import { AuditService } from './audit.service.js';
import { AuditQuery, ThesisHistoryQuery } from './dto/audit.dto.js';

@ApiTags('Historial')
@ApiBearerAuth()
@Controller()
export class AuditController {
  constructor(private readonly audit: AuditService) {}

  @Get('theses/:id/history')
  @ApiOperation({ summary: 'Historial de cambios de una tesis: qué cambió, quién y cuándo (si tienes acceso)' })
  thesisHistory(
    @CurrentUser() user: User,
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: ThesisHistoryQuery,
  ) {
    return this.audit.forThesis(user, id, query);
  }

  @Get('audit')
  @Roles('administrador')
  @ApiOperation({ summary: 'Historial de cambios de todo el sistema, con filtros' })
  list(@Query() query: AuditQuery) {
    return this.audit.list(query);
  }
}
