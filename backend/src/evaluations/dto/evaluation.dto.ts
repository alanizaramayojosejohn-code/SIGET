import { ApiProperty } from '@nestjs/swagger';
import { IsIn, IsObject, IsString, Length } from 'class-validator';
import { VERDICTS, type Scores, type Verdict } from '../rubric.js';

export class SetScoresDto {
  @ApiProperty({
    example: { c1: 15, c2: 14.5 },
    description: 'Nota de 0 a 20 (en pasos de 0,5) por id de criterio. Solo cambia los criterios que envíes.',
  })
  @IsObject()
  scores: Scores;
}

export class AddObservationDto {
  @ApiProperty({ example: 'El objetivo general no se relaciona con la hipótesis.' })
  @IsString()
  @Length(3, 1000)
  detail: string;
}

export class VerdictDto {
  @ApiProperty({ enum: VERDICTS })
  @IsIn(VERDICTS)
  verdict: Verdict;
}
