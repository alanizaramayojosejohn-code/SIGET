import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, MaxLength } from 'class-validator';

export class UploadReportDto {
  @ApiPropertyOptional({ description: 'Comentario sobre esta versión.' })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  comment?: string;
}
