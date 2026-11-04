import { Body, Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser, Roles } from '../auth/decorators.js';
import type { User } from '../users/user.entity.js';
import { AssignmentsService } from './assignments.service.js';
import { CreateAssignmentDto, PageQuery, UpdateAssignmentDto } from './dto/assignment.dto.js';

@ApiTags('Entregas (docente)')
@ApiBearerAuth()
@Roles('docente', 'administrador')
@Controller('assignments')
export class AssignmentsController {
  constructor(private readonly assignments: AssignmentsService) {}

  @Post()
  @ApiOperation({ summary: 'Crea una entrega y la asigna a una o varias tesis' })
  create(@CurrentUser() user: User, @Body() dto: CreateAssignmentDto) {
    return this.assignments.create(user, dto);
  }

  @Get()
  @ApiOperation({ summary: 'Mis entregas con su avance (el administrador ve todas)' })
  list(@CurrentUser() user: User, @Query() query: PageQuery) {
    return this.assignments.list(user, query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Detalle de una entrega con el estado de cada estudiante' })
  get(@CurrentUser() user: User, @Param('id', ParseUUIDPipe) id: string) {
    return this.assignments.get(user, id);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Edita título, indicaciones, fecha límite o la lista de estudiantes' })
  update(@CurrentUser() user: User, @Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateAssignmentDto) {
    return this.assignments.update(user, id, dto);
  }

  @Delete(':id')
  @HttpCode(204)
  @ApiOperation({ summary: 'Elimina la entrega y los archivos que subieron los estudiantes' })
  remove(@CurrentUser() user: User, @Param('id', ParseUUIDPipe) id: string) {
    return this.assignments.remove(user, id);
  }
}
