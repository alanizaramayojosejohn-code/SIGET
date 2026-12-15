import { IsString, Length } from 'class-validator';

export class CambiarPasswordDto {
  @IsString()
  @Length(8, 128, { message: 'La contraseña debe tener entre 8 y 128 caracteres' })
  passwordNueva: string;
}
