import { BadRequestException, Body, Controller, Get, HttpCode, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiProperty, ApiTags } from '@nestjs/swagger';
import { IsString, Length } from 'class-validator';
import type { User } from '../users/user.entity.js';
import { UsersService } from '../users/users.service.js';
import { AccountProvisioner } from './account-provisioner.js';
import { AllowPasswordPending, CurrentUser } from './decorators.js';

class ChangePasswordDto {
  @ApiProperty({ minLength: 8, maxLength: 128 })
  @IsString()
  @Length(8, 128, { message: 'La contraseña debe tener entre 8 y 128 caracteres' })
  newPassword: string;
}

@ApiTags('Autenticación')
@ApiBearerAuth()
@Controller('auth')
export class AuthController {
  constructor(
    private readonly users: UsersService,
    private readonly accounts: AccountProvisioner,
  ) {}

  @Get('me')
  @AllowPasswordPending()
  @ApiOperation({ summary: 'Perfil del usuario autenticado (lo crea en su primer ingreso)' })
  me(@CurrentUser() user: User) {
    return {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      mustChangePassword: user.mustChangePassword,
      studentCode: user.studentCode,
      area: user.area,
      lastAccessAt: user.lastAccessAt,
      createdAt: user.createdAt,
    };
  }

  @Post('password')
  @HttpCode(204)
  @AllowPasswordPending()
  @ApiOperation({ summary: 'Cambia la contraseña de la cuenta (obligatorio si es provisional)' })
  async changePassword(@CurrentUser() user: User, @Body() dto: ChangePasswordDto) {
    const password = dto.newPassword;
    const localPart = user.email.split('@')[0];
    if (/sisinf/i.test(password) || password.toLowerCase() === localPart || password.toLowerCase() === user.email) {
      throw new BadRequestException('Elige una contraseña distinta a la provisional y que no use tu correo');
    }
    if (!user.firebaseUid) throw new BadRequestException('Tu cuenta aún no está enlazada');

    await this.accounts.setPassword(user.firebaseUid, password);
    await this.users.markPasswordChanged(user);
  }
}
