import { IsIn, IsObject, IsString, Length } from 'class-validator';
import { VERDICTS, type Scores, type Verdict } from '../../../evaluations/rubric.js';

export class PuntuarDto {
  /** Nota de 0 a 20 (en pasos de 0,5) por id de criterio. Solo cambia los criterios que envíes. */
  @IsObject()
  scores: Scores;
}

export class AgregarObservacionDto {
  @IsString()
  @Length(3, 1000)
  detail: string;
}

export class DictamenDto {
  @IsIn(VERDICTS)
  verdict: Verdict;
}
