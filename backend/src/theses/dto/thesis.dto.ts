import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Matches,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';
import {
  MODALIDADES_TESIS,
  ESTADOS_TESIS,
  ROLES_TUTOR,
  type ModalidadTesis,
  type EstadoTesis,
  type RolTutor,
} from '../thesis.constants.js';

const toBoolean = ({ value }: { value: unknown }) =>
  value === 'true' ? true : value === 'false' ? false : value;

export class AsignacionTutorDto {
  @ApiProperty({ format: 'uuid', description: 'Usuario con rol docente.' })
  @IsUUID()
  tutorId: string;

  @ApiProperty({ enum: ROLES_TUTOR })
  @IsIn(ROLES_TUTOR)
  rol: RolTutor;
}

export class FijarRolTutorDto {
  @ApiProperty({ enum: ROLES_TUTOR })
  @IsIn(ROLES_TUTOR)
  rol: RolTutor;
}

export class CrearTesisDto {
  @ApiProperty({ format: 'uuid', description: 'Usuario con rol universitario.' })
  @IsUUID()
  estudianteId: string;

  @ApiProperty({ maxLength: 500 })
  @IsString()
  @Length(5, 500)
  titulo: string;

  @ApiProperty({ example: 'Ciencia de datos' })
  @IsString()
  @Length(2, 120)
  linea: string;

  @ApiProperty({ enum: MODALIDADES_TESIS })
  @IsIn(MODALIDADES_TESIS)
  modalidad: ModalidadTesis;

  @ApiProperty({ example: '2026-II' })
  @Matches(/^\d{4}-(I|II)$/, { message: 'periodo debe tener el formato AAAA-I o AAAA-II' })
  periodo: string;

  @ApiPropertyOptional({ type: [AsignacionTutorDto] })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(5)
  @ValidateNested({ each: true })
  @Type(() => AsignacionTutorDto)
  tutores?: AsignacionTutorDto[];
}

export class ActualizarTesisDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @Length(5, 500)
  titulo?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @Length(2, 120)
  linea?: string;

  @ApiPropertyOptional({ enum: MODALIDADES_TESIS })
  @IsOptional()
  @IsIn(MODALIDADES_TESIS)
  modalidad?: ModalidadTesis;

  @ApiPropertyOptional({ enum: ESTADOS_TESIS })
  @IsOptional()
  @IsIn(ESTADOS_TESIS)
  estado?: EstadoTesis;
}

export class ConsultaTesis {
  @ApiPropertyOptional({ default: 1, minimum: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  pagina = 1;

  @ApiPropertyOptional({ default: 20, minimum: 1, maximum: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limite = 20;

  @ApiPropertyOptional({ enum: ESTADOS_TESIS })
  @IsOptional()
  @IsIn(ESTADOS_TESIS)
  estado?: EstadoTesis;

  @ApiPropertyOptional({ description: 'true = tesis sin asesor; false = con asesor.' })
  @IsOptional()
  @Transform(toBoolean)
  @IsBoolean()
  sinAsesor?: boolean;

  @ApiPropertyOptional({ description: 'true = tesis sin jurado designado; false = con jurado.' })
  @IsOptional()
  @Transform(toBoolean)
  @IsBoolean()
  sinJurado?: boolean;

  @ApiPropertyOptional({ description: 'Busca en título, código y nombre del estudiante.' })
  @IsOptional()
  @IsString()
  @Length(1, 100)
  q?: string;
}

export class DesignarJuradoDto {
  @ApiProperty({ format: 'uuid', description: 'Presidente del jurado (docente o jurado).' })
  @IsUUID()
  presidenteId: string;

  @ApiProperty({ format: 'uuid', description: 'Secretario del jurado.' })
  @IsUUID()
  secretarioId: string;

  @ApiProperty({ format: 'uuid', description: 'Vocal del jurado.' })
  @IsUUID()
  vocalId: string;
}
