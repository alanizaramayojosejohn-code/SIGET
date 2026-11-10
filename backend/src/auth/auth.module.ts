import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { UsersModule } from '../users/users.module.js';
import { AccountProvisioner } from './account-provisioner.js';
import { AuthController } from './auth.controller.js';
import { AuthGuard } from './auth.guard.js';
import { FirebaseAccountProvisioner } from './firebase-account-provisioner.js';
import { FirebaseTokenVerifier } from './firebase-token-verifier.js';
import { RolesGuard } from './roles.guard.js';
import { TokenVerifier } from './token-verifier.js';

@Module({
  imports: [UsersModule],
  controllers: [AuthController],
  providers: [
    { provide: TokenVerifier, useClass: FirebaseTokenVerifier },
    { provide: AccountProvisioner, useClass: FirebaseAccountProvisioner },
    // El orden importa: primero autenticar, luego comprobar el rol.
    { provide: APP_GUARD, useClass: AuthGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
  ],
  exports: [AccountProvisioner],
})
export class AuthModule {}
