import { getAuth } from 'firebase-admin/auth';
import type { AppConfig } from '../../config/env.js';
import { UnauthorizedError } from '../http/errors.js';
import { firebaseApp } from './firebase-app.js';
import { TokenVerifier, type VerifiedToken } from './token-verifier.js';

export class FirebaseTokenVerifier extends TokenVerifier {
  constructor(private readonly config: AppConfig) {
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
      throw new UnauthorizedError('Token inválido o vencido');
    }
  }
}
