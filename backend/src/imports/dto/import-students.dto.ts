import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
  ValidateNested,
} from 'class-validator';

export const MAX_IMPORT_ROWS = 200;

/** Una fila del archivo: todo llega como texto, tal como se escribió en la planilla. */
export class ImportStudentRowDto {
  @ApiProperty({ example: 'Diego Andrés' })
  @IsString()
  @MaxLength(100)
  nombres: string;

  @ApiProperty({ example: 'Mamani Peralta' })
  @IsString()
  @MaxLength(100)
  apellidos: string;

  @ApiProperty({ example: '7777777', description: 'Carnet de identidad: con «sisINF» forma la contraseña provisional.' })
  @IsString()
  @MaxLength(30)
  carnet: string;

  @ApiPropertyOptional({ example: '2019-45088', description: 'Código universitario (AAAA-NNNNN).' })
  @IsOptional()
  @IsString()
  @MaxLength(30)
  codigo?: string;

  @ApiPropertyOptional({ description: 'Si se indica, se registra también la tesis.' })
  @IsOptional()
  @IsString()
  @MaxLength(600)
  titulo?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(150)
  linea?: string;

  @ApiPropertyOptional({ example: 'tesis', description: 'tesis, trabajo de investigación o suficiencia profesional.' })
  @IsOptional()
  @IsString()
  @MaxLength(60)
  modalidad?: string;

  @ApiPropertyOptional({ example: 'carla.meneses@sistemas.edu.bo', description: 'Correo del asesor.' })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  asesor?: string;
}

export class ImportStudentsDto {
  @ApiProperty({ type: [ImportStudentRowDto], maxItems: MAX_IMPORT_ROWS })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(MAX_IMPORT_ROWS)
  @ValidateNested({ each: true })
  @Type(() => ImportStudentRowDto)
  rows: ImportStudentRowDto[];

  @ApiProperty({ example: '2026-II', description: 'Periodo de las tesis que se creen.' })
  @Matches(/^\d{4}-(I|II)$/, { message: 'period debe tener el formato AAAA-I o AAAA-II' })
  period: string;

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'Asesor para las filas con tesis que no traen asesor propio.',
  })
  @IsOptional()
  @IsUUID()
  defaultAdvisorId?: string;

  @ApiPropertyOptional({ default: true, description: 'true: solo valida y muestra el resultado, sin crear nada.' })
  @IsOptional()
  @IsBoolean()
  dryRun?: boolean;
}
