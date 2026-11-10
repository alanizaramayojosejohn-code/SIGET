import {
  CanActivate,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
  type ExecutionContext,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import { UsersService } from '../users/users.service.js';
import type { User } from '../users/user.entity.js';
import { ALLOW_PASSWORD_PENDING, IS_PUBLIC } from './decorators.js';
import { TokenVerifier } from './token-verifier.js';

/**
 * Guard global: exige `Authorization: Bearer <ID token de Firebase>`, comprueba que el correo
 * sea institucional y verificado, y deja el usuario de SIGET en `request.user`.
 */
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly verifier: TokenVerifier,
    private readonly users: UsersService,
    private readonly config: ConfigService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;

    const request = context.switchToHttp().getRequest<Request & { user?: User }>();
    const token = /^Bearer (\S+)$/.exec(request.headers.authorization ?? '')?.[1];
    if (!token) throw new UnauthorizedException('Falta el token de acceso');

    const identity = await this.verifier.verify(token);

    const email = identity.email?.toLowerCase();
    const domain = this.config.get<string>('INSTITUTIONAL_EMAIL_DOMAIN')!;
    if (!email || !identity.emailVerified) {
      throw new ForbiddenException('El correo no está verificado');
    }
    if (!email.endsWith(`@${domain}`)) {
      throw new ForbiddenException(`Solo se permite el correo institucional (@${domain})`);
    }

    const user = await this.users.findOrProvision({ uid: identity.uid, email, name: identity.name });
    if (!user.active) throw new ForbiddenException('Tu cuenta está desactivada');

    const allowPending = this.reflector.getAllAndOverride<boolean>(ALLOW_PASSWORD_PENDING, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (user.mustChangePassword && !allowPending) {
      throw new ForbiddenException({
        message: 'Debes cambiar tu contraseña provisional antes de continuar',
        code: 'PASSWORD_CHANGE_REQUIRED',
      });
    }

    await this.users.touchAccess(user);

    request.user = user;
    return true;
  }
}
