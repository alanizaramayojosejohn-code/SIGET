import { Controller, Get } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { User } from '../users/user.entity.js';
import { CurrentUser } from './decorators.js';

@ApiTags('Autenticación')
@ApiBearerAuth()
@Controller('auth')
export class AuthController {
  @Get('me')
  @ApiOperation({ summary: 'Perfil del usuario autenticado (lo crea en su primer ingreso)' })
  me(@CurrentUser() user: User) {
    return { id: user.id, name: user.name, email: user.email, role: user.role };
  }
}
