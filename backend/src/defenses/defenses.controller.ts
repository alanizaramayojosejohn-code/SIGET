import { Body, Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Patch, Post, Put, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser, Roles } from '../auth/decorators.js';
import type { User } from '../users/user.entity.js';
import { DefensesService } from './defenses.service.js';
import { CreateDefenseDto, ListDefensesQuery, ScoreDto, UpdateDefenseDto } from './dto/defense.dto.js';

@ApiTags('Sustentaciones')
@ApiBearerAuth()
@Controller('defenses')
export class DefensesController {
  constructor(private readonly defenses: DefensesService) {}

  @Get()
  @ApiOperation({ summary: 'Sustentaciones visibles según tu rol, ordenadas por fecha' })
  list(@CurrentUser() user: User, @Query() query: ListDefensesQuery) {
    return this.defenses.list(user, query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Detalle de una sustentación (si tienes acceso a la tesis)' })
  get(@CurrentUser() user: User, @Param('id', ParseUUIDPipe) id: string) {
    return this.defenses.get(user, id);
  }

  @Post()
  @Roles('administrador')
  @ApiOperation({ summary: 'Programa la sustentación de una tesis aprobada por el jurado' })
  create(@CurrentUser() user: User, @Body() dto: CreateDefenseDto) {
    return this.defenses.schedule(user, dto);
  }

  @Patch(':id')
  @Roles('administrador')
  @ApiOperation({ summary: 'Reprograma o corrige la sustentación (solo mientras esté programada)' })
  update(@CurrentUser() user: User, @Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateDefenseDto) {
    return this.defenses.update(user, id, dto);
  }

  @Delete(':id')
  @HttpCode(204)
  @Roles('administrador')
  @ApiOperation({ summary: 'Cancela una sustentación programada' })
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.defenses.remove(id);
  }

  @Post(':id/hold')
  @HttpCode(200)
  @Roles('administrador', 'jurado', 'docente')
  @ApiOperation({ summary: 'Da la sustentación por realizada (coordinación o presidente del jurado, una vez llegada la fecha)' })
  hold(@CurrentUser() user: User, @Param('id', ParseUUIDPipe) id: string) {
    return this.defenses.hold(user, id);
  }

  @Put(':id/score')
  @Roles('jurado', 'docente')
  @ApiOperation({ summary: 'Un miembro del jurado registra o corrige su nota en el acta (0–20, pasos de 0,5)' })
  score(@CurrentUser() user: User, @Param('id', ParseUUIDPipe) id: string, @Body() dto: ScoreDto) {
    return this.defenses.score(user, id, dto);
  }

  @Post(':id/close')
  @HttpCode(200)
  @Roles('administrador', 'jurado', 'docente')
  @ApiOperation({ summary: 'Cierra el acta con las tres notas: la tesis queda aprobada o desaprobada' })
  close(@CurrentUser() user: User, @Param('id', ParseUUIDPipe) id: string) {
    return this.defenses.close(user, id);
  }
}
