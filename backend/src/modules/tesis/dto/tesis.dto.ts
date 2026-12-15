import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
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
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import {
  ESTADOS_TESIS,
  MODALIDADES_TESIS,
  ROLES_TUTOR,
  TAMANO_TRIBUNAL,
  type EstadoTesis,
  type ModalidadTesis,
  type RolTutor,
} from '../constantes.js';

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

/** Cambio de asesor: el nuevo docente que reemplaza al asesor actual. */
export class ReasignarAsesorDto {
  @IsUUID()
  tutorId: string;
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

/** El estudiante registra su tema: eso crea su proyecto de grado. */
export class RegistrarTemaDto {
  @IsString()
  @Length(5, 500)
  titulo: string;

  @IsString()
  @Length(10, 3000)
  descripcion: string;

  @IsString()
  @Length(2, 120)
  linea: string;

  @IsIn(MODALIDADES_TESIS)
  modalidad: ModalidadTesis;
}

/** Cambios que el estudiante puede hacer a su tema mientras no esté aprobado. */
export class ActualizarTemaDto {
  @IsOptional()
  @IsString()
  @Length(5, 500)
  titulo?: string;

  @IsOptional()
  @IsString()
  @Length(10, 3000)
  descripcion?: string;

  @IsOptional()
  @IsString()
  @Length(2, 120)
  linea?: string;

  @IsOptional()
  @IsIn(MODALIDADES_TESIS)
  modalidad?: ModalidadTesis;
}

/** Decisión del asesor sobre el tema. */
export class DictamenTemaDto {
  @IsIn(['aprobado', 'observado'])
  decision: 'aprobado' | 'observado';

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  comentario?: string;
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
  /** Los tres miembros del tribunal; no tienen cargo. */
  @IsArray()
  @ArrayMinSize(TAMANO_TRIBUNAL)
  @ArrayMaxSize(TAMANO_TRIBUNAL)
  @IsUUID('all', { each: true })
  juradoIds: string[];
}
