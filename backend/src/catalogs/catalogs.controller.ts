import { Body, Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Roles } from '../auth/decorators.js';
import { CatalogosService } from './catalogs.service.js';
import {
  ActualizarLineaDto,
  ActualizarPeriodoDto,
  ConsultaLineas,
  CrearLineaDto,
  CrearPeriodoDto,
} from './dto/catalog.dto.js';

@ApiTags('Catálogos')
@ApiBearerAuth()
@Controller('catalogs')
export class CatalogosController {
  constructor(private readonly catalogos: CatalogosService) {}

  @Get('lines')
  @ApiOperation({ summary: 'Líneas de investigación (cualquier usuario), con cuántas tesis usan cada una' })
  listarLineas(@Query() query: ConsultaLineas) {
    return this.catalogos.listarLineas(query);
  }

  @Post('lines')
  @Roles('administrador')
  @ApiOperation({ summary: 'Crea una línea de investigación' })
  crearLinea(@Body() dto: CrearLineaDto) {
    return this.catalogos.crearLinea(dto);
  }

  @Patch('lines/:id')
  @Roles('administrador')
  @ApiOperation({ summary: 'Renombra (también en sus tesis) o activa/desactiva una línea' })
  actualizarLinea(@Param('id', ParseUUIDPipe) id: string, @Body() dto: ActualizarLineaDto) {
    return this.catalogos.actualizarLinea(id, dto);
  }

  @Delete('lines/:id')
  @HttpCode(204)
  @Roles('administrador')
  @ApiOperation({ summary: 'Borra una línea sin tesis (si tiene, 409: hay que desactivarla)' })
  eliminarLinea(@Param('id', ParseUUIDPipe) id: string) {
    return this.catalogos.eliminarLinea(id);
  }

  @Get('periods')
  @ApiOperation({ summary: 'Periodos académicos, el más reciente primero; `vigente` marca el actual' })
  listarPeriodos() {
    return this.catalogos.listarPeriodos();
  }

  @Post('periods')
  @Roles('administrador')
  @ApiOperation({ summary: 'Crea un periodo académico' })
  crearPeriodo(@Body() dto: CrearPeriodoDto) {
    return this.catalogos.crearPeriodo(dto);
  }

  @Patch('periods/:id')
  @Roles('administrador')
  @ApiOperation({ summary: 'Cambia fechas o marca el periodo como vigente' })
  actualizarPeriodo(@Param('id', ParseUUIDPipe) id: string, @Body() dto: ActualizarPeriodoDto) {
    return this.catalogos.actualizarPeriodo(id, dto);
  }
}
