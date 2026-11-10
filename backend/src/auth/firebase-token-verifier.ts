import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { getAuth } from 'firebase-admin/auth';
import { firebaseApp } from './firebase-app.js';
import { TokenVerifier, type VerifiedToken } from './token-verifier.js';

@Injectable()
export class FirebaseTokenVerifier extends TokenVerifier {
  constructor(private readonly config: ConfigService) {
    super();
  }

  async verify(idToken: string): Promise<VerifiedToken> {
    const auth = getAuth(firebaseApp(this.config));
    try {
      const decoded = await auth.verifyIdToken(idToken);
      return {
        uid: decoded.uid,
        email: decoded.email,
        emailVerified: decoded.email_verified ?? false,
        name: typeof decoded.name === 'string' ? decoded.name : undefined,
      };
    } catch {
      throw new UnauthorizedException('Token inválido o vencido');
    }
  }
}
