import { Body, Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser, Roles } from '../auth/decorators.js';
import type { User } from '../users/user.entity.js';
import { CreateEventDto, ScheduleQuery, UpdateEventDto } from './dto/event.dto.js';
import { ScheduleService } from './schedule.service.js';

@ApiTags('Cronograma')
@ApiBearerAuth()
@Controller()
export class ScheduleController {
  constructor(private readonly schedule: ScheduleService) {}

  @Get('schedule')
  @ApiOperation({
    summary: 'Próximos eventos según tu rol: reuniones, hitos y fechas límite de entregas, ordenados por fecha',
  })
  list(@CurrentUser() user: User, @Query() query: ScheduleQuery) {
    return this.schedule.schedule(user, query);
  }

  @Post('events')
  @Roles('docente', 'administrador')
  @ApiOperation({ summary: 'Crea una reunión con un estudiante (docente) o un hito del periodo (administrador)' })
  create(@CurrentUser() user: User, @Body() dto: CreateEventDto) {
    return this.schedule.create(user, dto);
  }

  @Patch('events/:id')
  @Roles('docente', 'administrador')
  @ApiOperation({ summary: 'Edita un evento propio (el administrador, cualquiera)' })
  update(@CurrentUser() user: User, @Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateEventDto) {
    return this.schedule.update(user, id, dto);
  }

  @Delete('events/:id')
  @HttpCode(204)
  @Roles('docente', 'administrador')
  @ApiOperation({ summary: 'Elimina un evento propio (el administrador, cualquiera)' })
  remove(@CurrentUser() user: User, @Param('id', ParseUUIDPipe) id: string) {
    return this.schedule.remove(user, id);
  }
}
