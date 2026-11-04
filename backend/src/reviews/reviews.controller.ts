import { Body, Controller, Get, HttpCode, Param, ParseUUIDPipe, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser, Roles } from '../auth/decorators.js';
import type { User } from '../users/user.entity.js';
import { ListObservationsQuery, ReviewDto } from './dto/review.dto.js';
import { ReviewsService } from './reviews.service.js';

@ApiTags('Revisión y observaciones')
@ApiBearerAuth()
@Controller()
export class ReviewsController {
  constructor(private readonly reviews: ReviewsService) {}

  @Post('tasks/:id/review')
  @HttpCode(200)
  @Roles('docente', 'administrador')
  @ApiOperation({ summary: 'Aprueba u observa la última versión entregada de una tarea' })
  review(@CurrentUser() user: User, @Param('id', ParseUUIDPipe) id: string, @Body() dto: ReviewDto) {
    return this.reviews.review(user, id, dto);
  }

  @Get('observations')
  @ApiOperation({ summary: 'Observaciones visibles según tu rol, con filtros y paginación' })
  list(@CurrentUser() user: User, @Query() query: ListObservationsQuery) {
    return this.reviews.list(user, query);
  }

  @Post('observations/:id/resolve')
  @HttpCode(200)
  @Roles('universitario')
  @ApiOperation({ summary: 'El estudiante marca una observación como levantada' })
  resolve(@CurrentUser() user: User, @Param('id', ParseUUIDPipe) id: string) {
    return this.reviews.resolve(user, id);
  }
}
