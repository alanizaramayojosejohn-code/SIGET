import { Body, Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Post, Put } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser, Roles } from '../auth/decorators.js';
import type { User } from '../users/user.entity.js';
import { AddObservationDto, SetScoresDto, VerdictDto } from './dto/evaluation.dto.js';
import { EvaluationsService } from './evaluations.service.js';
import { MAX_SCORE, PASSING_SCORE, RUBRIC } from './rubric.js';

@ApiTags('Evaluación del jurado')
@ApiBearerAuth()
@Controller()
export class EvaluationsController {
  constructor(private readonly evaluations: EvaluationsService) {}

  @Get('rubric')
  @ApiOperation({ summary: 'Criterios de la rúbrica, su peso y la nota mínima para aprobar' })
  rubric() {
    return { criteria: RUBRIC, maxScore: MAX_SCORE, passingScore: PASSING_SCORE };
  }

  @Get('evaluations/mine')
  @Roles('jurado', 'docente')
  @ApiOperation({ summary: 'Mis tesis como jurado y el estado de mi evaluación en cada una' })
  mineList(@CurrentUser() user: User) {
    return this.evaluations.mineList(user);
  }

  @Get('theses/:id/evaluation')
  @Roles('jurado', 'docente')
  @ApiOperation({ summary: 'Mi evaluación de esta tesis (borrador vacío si aún no empecé)' })
  mine(@CurrentUser() user: User, @Param('id', ParseUUIDPipe) id: string) {
    return this.evaluations.mine(user, id);
  }

  @Put('theses/:id/evaluation/scores')
  @Roles('jurado', 'docente')
  @ApiOperation({ summary: 'Califica uno o varios criterios (0 a 20, pasos de 0,5)' })
  setScores(@CurrentUser() user: User, @Param('id', ParseUUIDPipe) id: string, @Body() dto: SetScoresDto) {
    return this.evaluations.setScores(user, id, dto);
  }

  @Post('theses/:id/evaluation/observations')
  @Roles('jurado', 'docente')
  @ApiOperation({ summary: 'Agrega una observación al informe' })
  addObservation(@CurrentUser() user: User, @Param('id', ParseUUIDPipe) id: string, @Body() dto: AddObservationDto) {
    return this.evaluations.addObservation(user, id, dto);
  }

  @Delete('theses/:id/evaluation/observations/:observationId')
  @Roles('jurado', 'docente')
  @ApiOperation({ summary: 'Quita una observación propia (antes de dictaminar)' })
  removeObservation(
    @CurrentUser() user: User,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('observationId', ParseUUIDPipe) observationId: string,
  ) {
    return this.evaluations.removeObservation(user, id, observationId);
  }

  @Post('theses/:id/evaluation/verdict')
  @HttpCode(200)
  @Roles('jurado', 'docente')
  @ApiOperation({ summary: 'Emite mi dictamen (definitivo): aprobado, observado o desaprobado' })
  verdict(@CurrentUser() user: User, @Param('id', ParseUUIDPipe) id: string, @Body() dto: VerdictDto) {
    return this.evaluations.verdict(user, id, dto);
  }

  @Get('theses/:id/evaluations')
  @ApiOperation({
    summary: 'Todas las evaluaciones de la tesis por versión del informe (administrador y tutores completas; estudiante, solo dictámenes)',
  })
  all(@CurrentUser() user: User, @Param('id', ParseUUIDPipe) id: string) {
    return this.evaluations.all(user, id);
  }
}
