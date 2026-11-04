import {
  Body,
  Controller,
  Get,
  Header,
  Param,
  ParseUUIDPipe,
  Post,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiBody, ApiConsumes, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser, Roles } from '../auth/decorators.js';
import type { User } from '../users/user.entity.js';
import { UploadReportDto } from './dto/upload-report.dto.js';
import { ReportsService } from './reports.service.js';

@ApiTags('Informe final')
@ApiBearerAuth()
@Controller('theses/:id/report')
export class ReportsController {
  constructor(private readonly reports: ReportsService) {}

  @Get()
  @ApiOperation({ summary: 'Versiones del informe final de la tesis (quien tenga acceso a ella)' })
  list(@CurrentUser() user: User, @Param('id', ParseUUIDPipe) id: string) {
    return this.reports.list(user, id);
  }

  @Post()
  @Roles('universitario')
  @UseInterceptors(FileInterceptor('file'))
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      required: ['file'],
      properties: {
        file: { type: 'string', format: 'binary', description: 'PDF o DOCX' },
        comment: { type: 'string', description: 'Comentario sobre esta versión (opcional)' },
      },
    },
  })
  @ApiOperation({ summary: 'El estudiante sube una nueva versión del informe final' })
  upload(
    @CurrentUser() user: User,
    @Param('id', ParseUUIDPipe) id: string,
    @UploadedFile() file: Express.Multer.File | undefined,
    @Body() dto: UploadReportDto,
  ) {
    return this.reports.upload(user, id, file, dto.comment);
  }

  @Get(':reportId/file')
  @Header('X-Content-Type-Options', 'nosniff')
  @ApiOperation({ summary: 'Descarga una versión del informe final' })
  download(
    @CurrentUser() user: User,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('reportId', ParseUUIDPipe) reportId: string,
  ) {
    return this.reports.download(user, id, reportId);
  }
}
