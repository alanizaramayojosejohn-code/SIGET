import { Body, Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Patch, Post, Put, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser, Roles } from '../auth/decorators.js';
import type { User } from '../users/user.entity.js';
import {
  ActualizarTesisDto,
  ConsultaTesis,
  CrearTesisDto,
  DesignarJuradoDto,
  FijarRolTutorDto,
} from './dto/thesis.dto.js';
import { JuradoService } from './jury.service.js';
import { TesisService } from './theses.service.js';

@ApiTags('Tesis')
@ApiBearerAuth()
@Controller('theses')
export class TesisController {
  constructor(
    private readonly theses: TesisService,
    private readonly jury: JuradoService,
  ) {}

  @Get()
  @ApiOperation({ summary: 'Lista tesis: todas (administrador), las que asesoras (docente) o la propia (universitario)' })
  listar(@CurrentUser() user: User, @Query() query: ConsultaTesis) {
    return this.theses.listar(user, query);
  }

  @Get('mine')
  @Roles('universitario')
  @ApiOperation({ summary: 'Mi tesis, con mis tutores' })
  miTesis(@CurrentUser() user: User) {
    return this.theses.miTesis(user);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Detalle de una tesis (si tienes acceso)' })
  obtener(@CurrentUser() user: User, @Param('id', ParseUUIDPipe) id: string) {
    return this.theses.obtener(user, id);
  }

  @Post()
  @Roles('administrador')
  @ApiOperation({ summary: 'Registra la tesis de un estudiante, opcionalmente con sus tutores' })
  crear(@Body() dto: CrearTesisDto) {
    return this.theses.crear(dto);
  }

  @Patch(':id')
  @Roles('administrador', 'docente')
  @ApiOperation({ summary: 'Actualiza la tesis; el asesor solo puede cambiar el estado (limitado)' })
  actualizar(@CurrentUser() user: User, @Param('id', ParseUUIDPipe) id: string, @Body() dto: ActualizarTesisDto) {
    return this.theses.actualizar(user, id, dto);
  }

  @Put(':id/tutors/:tutorId')
  @Roles('administrador')
  @ApiOperation({ summary: 'Asigna un tutor a la tesis o cambia su rol (asesor, coasesor, metodólogo)' })
  asignarTutor(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('tutorId', ParseUUIDPipe) tutorId: string,
    @Body() dto: FijarRolTutorDto,
  ) {
    return this.theses.asignarTutor(id, tutorId, dto.rol);
  }

  @Delete(':id/tutors/:tutorId')
  @HttpCode(204)
  @Roles('administrador')
  @ApiOperation({ summary: 'Quita un tutor de la tesis' })
  quitarTutor(@Param('id', ParseUUIDPipe) id: string, @Param('tutorId', ParseUUIDPipe) tutorId: string) {
    return this.theses.quitarTutor(id, tutorId);
  }

  @Put(':id/jury')
  @Roles('administrador')
  @ApiOperation({ summary: 'Designa (o reemplaza) el jurado: presidente, secretario y vocal. La tesis pasa a «jurado»' })
  designarJurado(
    @CurrentUser() user: User,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: DesignarJuradoDto,
  ) {
    return this.jury.designar(user, id, dto);
  }

  @Delete(':id/jury')
  @HttpCode(204)
  @Roles('administrador')
  @ApiOperation({ summary: 'Quita el jurado y devuelve la tesis a «en revisión» (solo antes de la defensa)' })
  quitarJurado(@Param('id', ParseUUIDPipe) id: string) {
    return this.jury.quitar(id);
  }
}
