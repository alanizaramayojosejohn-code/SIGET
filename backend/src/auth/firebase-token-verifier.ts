import { Injectable, ServiceUnavailableException, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { cert, getApp, getApps, initializeApp, type App } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { TokenVerifier, type VerifiedToken } from './token-verifier.js';

@Injectable()
export class FirebaseTokenVerifier extends TokenVerifier {
  constructor(private readonly config: ConfigService) {
    super();
  }

  private app(): App {
    if (getApps().length) return getApp();

    const projectId = this.config.get<string>('FIREBASE_PROJECT_ID');
    const clientEmail = this.config.get<string>('FIREBASE_CLIENT_EMAIL');
    const privateKey = this.config.get<string>('FIREBASE_PRIVATE_KEY')?.replace(/\\n/g, '\n');
    if (!projectId || !clientEmail || !privateKey) {
      throw new ServiceUnavailableException('Firebase no está configurado en el servidor');
    }
    return initializeApp({ credential: cert({ projectId, clientEmail, privateKey }) });
  }

  async verify(idToken: string): Promise<VerifiedToken> {
    const auth = getAuth(this.app());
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
