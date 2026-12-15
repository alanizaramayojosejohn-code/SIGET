import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsOptional,
  IsString,
  IsUUID,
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

  @IsOptional()
  @IsString()
  @MaxLength(120)
  carrera?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  mencion?: string;

  /** Correo del asesor; se le reserva al estudiante hasta que registre su tema. */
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
  filas: FilaImportacionDto[];

  /** Asesor para las filas que no traen asesor propio. */
  @IsOptional()
  @IsUUID()
  asesorPorDefectoId?: string;

  /** true: solo valida y muestra el resultado, sin crear nada. */
  @IsOptional()
  @IsBoolean()
  soloValidar?: boolean;
}
