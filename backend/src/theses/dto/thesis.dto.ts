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
  THESIS_MODALITIES,
  THESIS_STATUSES,
  TUTOR_ROLES,
  type ThesisModality,
  type ThesisStatus,
  type TutorRole,
} from '../thesis.constants.js';

const toBoolean = ({ value }: { value: unknown }) =>
  value === 'true' ? true : value === 'false' ? false : value;

export class TutorAssignmentDto {
  @ApiProperty({ format: 'uuid', description: 'Usuario con rol docente.' })
  @IsUUID()
  tutorId: string;

  @ApiProperty({ enum: TUTOR_ROLES })
  @IsIn(TUTOR_ROLES)
  role: TutorRole;
}

export class SetTutorRoleDto {
  @ApiProperty({ enum: TUTOR_ROLES })
  @IsIn(TUTOR_ROLES)
  role: TutorRole;
}

export class CreateThesisDto {
  @ApiProperty({ format: 'uuid', description: 'Usuario con rol universitario.' })
  @IsUUID()
  studentId: string;

  @ApiProperty({ maxLength: 500 })
  @IsString()
  @Length(5, 500)
  title: string;

  @ApiProperty({ example: 'Ciencia de datos' })
  @IsString()
  @Length(2, 120)
  line: string;

  @ApiProperty({ enum: THESIS_MODALITIES })
  @IsIn(THESIS_MODALITIES)
  modality: ThesisModality;

  @ApiProperty({ example: '2026-II' })
  @Matches(/^\d{4}-(I|II)$/, { message: 'period debe tener el formato AAAA-I o AAAA-II' })
  period: string;

  @ApiPropertyOptional({ type: [TutorAssignmentDto] })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(5)
  @ValidateNested({ each: true })
  @Type(() => TutorAssignmentDto)
  tutors?: TutorAssignmentDto[];
}

export class UpdateThesisDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @Length(5, 500)
  title?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @Length(2, 120)
  line?: string;

  @ApiPropertyOptional({ enum: THESIS_MODALITIES })
  @IsOptional()
  @IsIn(THESIS_MODALITIES)
  modality?: ThesisModality;

  @ApiPropertyOptional({ enum: THESIS_STATUSES })
  @IsOptional()
  @IsIn(THESIS_STATUSES)
  status?: ThesisStatus;
}

export class ListThesesQuery {
  @ApiPropertyOptional({ default: 1, minimum: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page = 1;

  @ApiPropertyOptional({ default: 20, minimum: 1, maximum: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit = 20;

  @ApiPropertyOptional({ enum: THESIS_STATUSES })
  @IsOptional()
  @IsIn(THESIS_STATUSES)
  status?: ThesisStatus;

  @ApiPropertyOptional({ description: 'true = tesis sin asesor; false = con asesor.' })
  @IsOptional()
  @Transform(toBoolean)
  @IsBoolean()
  withoutAdvisor?: boolean;

  @ApiPropertyOptional({ description: 'true = tesis sin jurado designado; false = con jurado.' })
  @IsOptional()
  @Transform(toBoolean)
  @IsBoolean()
  withoutJury?: boolean;

  @ApiPropertyOptional({ description: 'Busca en título, código y nombre del estudiante.' })
  @IsOptional()
  @IsString()
  @Length(1, 100)
  q?: string;
}

export class DesignateJuryDto {
  @ApiProperty({ format: 'uuid', description: 'Presidente del jurado (docente o jurado).' })
  @IsUUID()
  presidentId: string;

  @ApiProperty({ format: 'uuid', description: 'Secretario del jurado.' })
  @IsUUID()
  secretaryId: string;

  @ApiProperty({ format: 'uuid', description: 'Vocal del jurado.' })
  @IsUUID()
  vocalId: string;
}
