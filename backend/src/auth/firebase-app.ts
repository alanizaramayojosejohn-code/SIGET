import { ServiceUnavailableException } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import { cert, getApp, getApps, initializeApp, type App } from 'firebase-admin/app';

/** App de Firebase Admin del servidor (se inicializa una sola vez con la cuenta de servicio). */
export function firebaseApp(config: ConfigService): App {
  if (getApps().length) return getApp();

  const projectId = config.get<string>('FIREBASE_PROJECT_ID');
  const clientEmail = config.get<string>('FIREBASE_CLIENT_EMAIL');
  const privateKey = config.get<string>('FIREBASE_PRIVATE_KEY')?.replace(/\\n/g, '\n');
  if (!projectId || !clientEmail || !privateKey) {
    throw new ServiceUnavailableException('Firebase no está configurado en el servidor');
  }
  return initializeApp({ credential: cert({ projectId, clientEmail, privateKey }) });
}
