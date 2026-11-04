import { Body, Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Patch, Post, Put, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser, Roles } from '../auth/decorators.js';
import type { User } from '../users/user.entity.js';
import {
  CreateThesisDto,
  DesignateJuryDto,
  ListThesesQuery,
  SetTutorRoleDto,
  UpdateThesisDto,
} from './dto/thesis.dto.js';
import { JuryService } from './jury.service.js';
import { ThesesService } from './theses.service.js';

@ApiTags('Tesis')
@ApiBearerAuth()
@Controller('theses')
export class ThesesController {
  constructor(
    private readonly theses: ThesesService,
    private readonly jury: JuryService,
  ) {}

  @Get()
  @ApiOperation({ summary: 'Lista tesis: todas (administrador), las que asesoras (docente) o la propia (universitario)' })
  list(@CurrentUser() user: User, @Query() query: ListThesesQuery) {
    return this.theses.list(user, query);
  }

  @Get('mine')
  @Roles('universitario')
  @ApiOperation({ summary: 'Mi tesis, con mis tutores' })
  mine(@CurrentUser() user: User) {
    return this.theses.mine(user);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Detalle de una tesis (si tienes acceso)' })
  get(@CurrentUser() user: User, @Param('id', ParseUUIDPipe) id: string) {
    return this.theses.get(user, id);
  }

  @Post()
  @Roles('administrador')
  @ApiOperation({ summary: 'Registra la tesis de un estudiante, opcionalmente con sus tutores' })
  create(@Body() dto: CreateThesisDto) {
    return this.theses.create(dto);
  }

  @Patch(':id')
  @Roles('administrador', 'docente')
  @ApiOperation({ summary: 'Actualiza la tesis; el asesor solo puede cambiar el estado (limitado)' })
  update(@CurrentUser() user: User, @Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateThesisDto) {
    return this.theses.update(user, id, dto);
  }

  @Put(':id/tutors/:tutorId')
  @Roles('administrador')
  @ApiOperation({ summary: 'Asigna un tutor a la tesis o cambia su rol (asesor, coasesor, metodólogo)' })
  setTutor(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('tutorId', ParseUUIDPipe) tutorId: string,
    @Body() dto: SetTutorRoleDto,
  ) {
    return this.theses.setTutor(id, tutorId, dto.role);
  }

  @Delete(':id/tutors/:tutorId')
  @HttpCode(204)
  @Roles('administrador')
  @ApiOperation({ summary: 'Quita un tutor de la tesis' })
  removeTutor(@Param('id', ParseUUIDPipe) id: string, @Param('tutorId', ParseUUIDPipe) tutorId: string) {
    return this.theses.removeTutor(id, tutorId);
  }

  @Put(':id/jury')
  @Roles('administrador')
  @ApiOperation({ summary: 'Designa (o reemplaza) el jurado: presidente, secretario y vocal. La tesis pasa a «jurado»' })
  designateJury(
    @CurrentUser() user: User,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: DesignateJuryDto,
  ) {
    return this.jury.designate(user, id, dto);
  }

  @Delete(':id/jury')
  @HttpCode(204)
  @Roles('administrador')
  @ApiOperation({ summary: 'Quita el jurado y devuelve la tesis a «en revisión» (solo antes de la sustentación)' })
  clearJury(@Param('id', ParseUUIDPipe) id: string) {
    return this.jury.clear(id);
  }
}
