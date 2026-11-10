import { Body, Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Roles } from '../auth/decorators.js';
import { CatalogsService } from './catalogs.service.js';
import { CreateLineDto, CreatePeriodDto, ListLinesQuery, UpdateLineDto, UpdatePeriodDto } from './dto/catalog.dto.js';

@ApiTags('Catálogos')
@ApiBearerAuth()
@Controller('catalogs')
export class CatalogsController {
  constructor(private readonly catalogs: CatalogsService) {}

  @Get('lines')
  @ApiOperation({ summary: 'Líneas de investigación (cualquier usuario), con cuántas tesis usan cada una' })
  listLines(@Query() query: ListLinesQuery) {
    return this.catalogs.listLines(query);
  }

  @Post('lines')
  @Roles('administrador')
  @ApiOperation({ summary: 'Crea una línea de investigación' })
  createLine(@Body() dto: CreateLineDto) {
    return this.catalogs.createLine(dto);
  }

  @Patch('lines/:id')
  @Roles('administrador')
  @ApiOperation({ summary: 'Renombra (también en sus tesis) o activa/desactiva una línea' })
  updateLine(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateLineDto) {
    return this.catalogs.updateLine(id, dto);
  }

  @Delete('lines/:id')
  @HttpCode(204)
  @Roles('administrador')
  @ApiOperation({ summary: 'Borra una línea sin tesis (si tiene, 409: hay que desactivarla)' })
  removeLine(@Param('id', ParseUUIDPipe) id: string) {
    return this.catalogs.removeLine(id);
  }

  @Get('periods')
  @ApiOperation({ summary: 'Periodos académicos, el más reciente primero; `current` marca el vigente' })
  listPeriods() {
    return this.catalogs.listPeriods();
  }

  @Post('periods')
  @Roles('administrador')
  @ApiOperation({ summary: 'Crea un periodo académico' })
  createPeriod(@Body() dto: CreatePeriodDto) {
    return this.catalogs.createPeriod(dto);
  }

  @Patch('periods/:id')
  @Roles('administrador')
  @ApiOperation({ summary: 'Cambia fechas o marca el periodo como vigente' })
  updatePeriod(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdatePeriodDto) {
    return this.catalogs.updatePeriod(id, dto);
  }
}
