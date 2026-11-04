import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsIn,
  IsISO8601,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  MaxLength,
  Max,
  Min,
} from 'class-validator';
import { TASK_STATUSES, type TaskStatus } from '../assignment.constants.js';

export class CreateAssignmentDto {
  @ApiProperty({ example: 'Capítulo II · Metodología' })
  @IsString()
  @Length(3, 200)
  title: string;

  @ApiPropertyOptional({ description: 'Indicaciones para el estudiante.' })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  description?: string;

  @ApiProperty({ example: '2026-12-01T23:59:00-05:00', description: 'Fecha límite (ISO 8601).' })
  @IsISO8601({ strict: true })
  dueAt: string;

  @ApiProperty({ type: [String], description: 'Tesis (estudiantes) a las que se asigna.' })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(200)
  @ArrayUnique()
  @IsUUID('all', { each: true })
  thesisIds: string[];
}

export class UpdateAssignmentDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @Length(3, 200)
  title?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  description?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsISO8601({ strict: true })
  dueAt?: string;

  @ApiPropertyOptional({
    type: [String],
    description: 'Lista completa de tesis asignadas. Quitar una con archivos subidos no está permitido.',
  })
  @IsOptional()
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(200)
  @ArrayUnique()
  @IsUUID('all', { each: true })
  thesisIds?: string[];
}

export class PageQuery {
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
}

export class ListTasksQuery extends PageQuery {
  @ApiPropertyOptional({ enum: TASK_STATUSES })
  @IsOptional()
  @IsIn(TASK_STATUSES)
  status?: TaskStatus;

  @ApiPropertyOptional({ description: 'Solo las tareas de esta tesis.' })
  @IsOptional()
  @IsUUID()
  thesisId?: string;

  @ApiPropertyOptional({ description: 'Solo las tareas creadas por este docente (su «panel de tutor»).' })
  @IsOptional()
  @IsUUID()
  createdBy?: string;
}

export class SubmitTaskDto {
  @ApiPropertyOptional({ description: 'Comentario para el tutor.' })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  comment?: string;
}
