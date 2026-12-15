import { getAuth } from 'firebase-admin/auth';
import type { ConfigApp } from '../../config/entorno.js';
import { ErrorNoAutenticado } from '../http/errores.js';
import { appFirebase } from './app-firebase.js';
import { VerificadorToken, type TokenVerificado } from './verificador-token.js';

export class VerificadorTokenFirebase extends VerificadorToken {
  constructor(private readonly config: ConfigApp) {
    super();
  }

  async verificar(idToken: string): Promise<TokenVerificado> {
    const auth = getAuth(appFirebase(this.config));
    try {
      const decoded = await auth.verifyIdToken(idToken);
      return {
        uid: decoded.uid,
        correo: decoded.email,
        correoVerificado: decoded.email_verified ?? false,
        nombre: typeof decoded.name === 'string' ? decoded.name : undefined,
      };
    } catch {
      throw new ErrorNoAutenticado('Token inválido o vencido');
    }
  }
}
