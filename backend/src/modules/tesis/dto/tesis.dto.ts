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
  ESTADOS_TESIS,
  MODALIDADES_TESIS,
  ROLES_TUTOR,
  type EstadoTesis,
  type ModalidadTesis,
  type RolTutor,
} from '../../../theses/thesis.constants.js';

const toBoolean = ({ value }: { value: unknown }) =>
  value === 'true' ? true : value === 'false' ? false : value;

export class AsignacionTutorDto {
  @IsUUID()
  tutorId: string;

  @IsIn(ROLES_TUTOR)
  rol: RolTutor;
}

export class FijarRolTutorDto {
  @IsIn(ROLES_TUTOR)
  rol: RolTutor;
}

export class CrearTesisDto {
  @IsUUID()
  estudianteId: string;

  @IsString()
  @Length(5, 500)
  titulo: string;

  @IsString()
  @Length(2, 120)
  linea: string;

  @IsIn(MODALIDADES_TESIS)
  modalidad: ModalidadTesis;

  @Matches(/^\d{4}-(I|II)$/, { message: 'periodo debe tener el formato AAAA-I o AAAA-II' })
  periodo: string;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(5)
  @ValidateNested({ each: true })
  @Type(() => AsignacionTutorDto)
  tutores?: AsignacionTutorDto[];
}

export class ActualizarTesisDto {
  @IsOptional()
  @IsString()
  @Length(5, 500)
  titulo?: string;

  @IsOptional()
  @IsString()
  @Length(2, 120)
  linea?: string;

  @IsOptional()
  @IsIn(MODALIDADES_TESIS)
  modalidad?: ModalidadTesis;

  @IsOptional()
  @IsIn(ESTADOS_TESIS)
  estado?: EstadoTesis;
}

export class ConsultaTesis {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  pagina = 1;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limite = 20;

  @IsOptional()
  @IsIn(ESTADOS_TESIS)
  estado?: EstadoTesis;

  @IsOptional()
  @Transform(toBoolean)
  @IsBoolean()
  sinAsesor?: boolean;

  @IsOptional()
  @Transform(toBoolean)
  @IsBoolean()
  sinJurado?: boolean;

  @IsOptional()
  @IsString()
  @Length(1, 100)
  q?: string;
}

export class DesignarJuradoDto {
  @IsUUID()
  presidenteId: string;

  @IsUUID()
  secretarioId: string;

  @IsUUID()
  vocalId: string;
}
