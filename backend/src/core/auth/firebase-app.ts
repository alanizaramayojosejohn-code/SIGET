import { cert, getApp, getApps, initializeApp, type App } from 'firebase-admin/app';
import type { AppConfig } from '../../config/env.js';
import { ServiceUnavailableError } from '../http/errors.js';

/** App de Firebase Admin del servidor (se inicializa una sola vez con la cuenta de servicio). */
export function firebaseApp(config: AppConfig): App {
  if (getApps().length) return getApp();

  const projectId = config.FIREBASE_PROJECT_ID;
  const clientEmail = config.FIREBASE_CLIENT_EMAIL;
  const privateKey = config.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, '\n');
  if (!projectId || !clientEmail || !privateKey) {
    throw new ServiceUnavailableError('Firebase no está configurado en el servidor');
  }
  return initializeApp({ credential: cert({ projectId, clientEmail, privateKey }) });
}
