import { IsOptional, IsString, MaxLength } from 'class-validator';

export class SubirInformeDto {
  /** Comentario sobre esta versión. */
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  comment?: string;
}
