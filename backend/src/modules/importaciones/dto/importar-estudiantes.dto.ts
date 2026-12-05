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

export const MAX_FILAS_IMPORTACION = 200;

/** Una fila del archivo: todo llega como texto, tal como se escribió en la planilla. */
export class FilaImportacionDto {
  @IsString()
  @MaxLength(100)
  nombres: string;

  @IsString()
  @MaxLength(100)
  apellidos: string;

  /** Carnet de identidad: con «sisINF» forma la contraseña provisional. */
  @IsString()
  @MaxLength(30)
  carnet: string;

  /** Código universitario (AAAA-NNNNN). */
  @IsOptional()
  @IsString()
  @MaxLength(30)
  codigo?: string;

  /** Si se indica, se registra también la tesis. */
  @IsOptional()
  @IsString()
  @MaxLength(600)
  titulo?: string;

  @IsOptional()
  @IsString()
  @MaxLength(150)
  linea?: string;

  /** tesis, trabajo de investigación o suficiencia profesional. */
  @IsOptional()
  @IsString()
  @MaxLength(60)
  modalidad?: string;

  /** Correo del asesor. */
  @IsOptional()
  @IsString()
  @MaxLength(255)
  asesor?: string;
}

export class ImportarEstudiantesDto {
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(MAX_FILAS_IMPORTACION)
  @ValidateNested({ each: true })
  @Type(() => FilaImportacionDto)
  rows: FilaImportacionDto[];

  /** Periodo de las tesis que se creen. */
  @Matches(/^\d{4}-(I|II)$/, { message: 'period debe tener el formato AAAA-I o AAAA-II' })
  period: string;

  /** Asesor para las filas con tesis que no traen asesor propio. */
  @IsOptional()
  @IsUUID()
  defaultAdvisorId?: string;

  /** true: solo valida y muestra el resultado, sin crear nada. */
  @IsOptional()
  @IsBoolean()
  dryRun?: boolean;
}
