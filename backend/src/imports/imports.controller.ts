import { Body, Controller, HttpCode, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Roles } from '../auth/decorators.js';
import { ImportStudentsDto } from './dto/import-students.dto.js';
import { ImportsService } from './imports.service.js';

@ApiTags('Importaciones')
@ApiBearerAuth()
@Roles('administrador')
@Controller('imports')
export class ImportsController {
  constructor(private readonly imports: ImportsService) {}

  @Post('students')
  @HttpCode(200)
  @ApiOperation({
    summary:
      'Alta masiva de estudiantes: cuenta (nombre.apellido@dominio, contraseña carnet+sisINF a cambiar en el primer ingreso), y opcionalmente su tesis y asesor. Con dryRun solo valida',
  })
  students(@Body() dto: ImportStudentsDto) {
    return this.imports.importStudents(dto);
  }
}
