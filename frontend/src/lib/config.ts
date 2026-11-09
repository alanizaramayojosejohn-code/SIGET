/**
 * Configuración de conexión. Si faltan estas variables (ver `.env.example`) el frontend arranca
 * en modo demostración, con cuentas y datos simulados, igual que antes de existir el backend.
 */
const env = import.meta.env

export const API_URL: string = (env.VITE_API_URL ?? '').replace(/\/$/, '')

export const firebaseConfig = {
  apiKey: env.VITE_FIREBASE_API_KEY ?? '',
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN ?? '',
  projectId: env.VITE_FIREBASE_PROJECT_ID ?? '',
  appId: env.VITE_FIREBASE_APP_ID ?? '',
}

/** Hay backend y Firebase configurados: se usa la API real en lugar de los datos simulados. */
export const backendEnabled = Boolean(API_URL && firebaseConfig.apiKey && firebaseConfig.projectId)
