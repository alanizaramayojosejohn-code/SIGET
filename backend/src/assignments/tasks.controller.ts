import {
  Body,
  Controller,
  Get,
  Header,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiBody, ApiConsumes, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser, Roles } from '../auth/decorators.js';
import type { User } from '../users/user.entity.js';
import { ListTasksQuery, SubmitTaskDto } from './dto/assignment.dto.js';
import { TasksService } from './tasks.service.js';

@ApiTags('Tareas')
@ApiBearerAuth()
@Controller('tasks')
export class TasksController {
  constructor(private readonly tasks: TasksService) {}

  @Get()
  @ApiOperation({
    summary: 'Tareas visibles según tu rol: las tuyas (universitario) o las de tus tesis (docente)',
  })
  list(@CurrentUser() user: User, @Query() query: ListTasksQuery) {
    return this.tasks.list(user, query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Detalle de una tarea con sus versiones subidas' })
  get(@CurrentUser() user: User, @Param('id', ParseUUIDPipe) id: string) {
    return this.tasks.get(user, id);
  }

  @Post(':id/submissions')
  @Roles('universitario')
  @UseInterceptors(FileInterceptor('file'))
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      required: ['file'],
      properties: {
        file: { type: 'string', format: 'binary', description: 'PDF, DOCX o ZIP' },
        comment: { type: 'string', description: 'Comentario para el tutor (opcional)' },
      },
    },
  })
  @ApiOperation({ summary: 'Sube una versión de la tarea (pendiente u observada)' })
  submit(
    @CurrentUser() user: User,
    @Param('id', ParseUUIDPipe) id: string,
    @UploadedFile() file: Express.Multer.File | undefined,
    @Body() dto: SubmitTaskDto,
  ) {
    return this.tasks.submit(user, id, file, dto.comment);
  }

  @Get(':id/materials/:materialId/file')
  @Header('X-Content-Type-Options', 'nosniff')
  @ApiOperation({ summary: 'Descarga un archivo de ayuda de la entrega' })
  downloadMaterial(
    @CurrentUser() user: User,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('materialId', ParseUUIDPipe) materialId: string,
  ) {
    return this.tasks.downloadMaterial(user, id, materialId);
  }

  @Get(':id/submissions/:submissionId/file')
  @Header('X-Content-Type-Options', 'nosniff')
  @ApiOperation({ summary: 'Descarga un archivo subido' })
  download(
    @CurrentUser() user: User,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('submissionId', ParseUUIDPipe) submissionId: string,
  ) {
    return this.tasks.download(user, id, submissionId);
  }
}
