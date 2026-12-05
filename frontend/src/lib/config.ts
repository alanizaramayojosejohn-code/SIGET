/** Configuración de conexión con la API y Firebase (ver `.env.example`). */
const env = import.meta.env

/** Lee una variable obligatoria: si falta, falla al arrancar con un mensaje claro. */
function requerido(nombre: string, valor: string | undefined): string {
  if (!valor) {
    throw new Error(
      `Falta la variable de entorno ${nombre}. Copia frontend/.env.example a frontend/.env.local y completa los valores.`,
    )
  }
  return valor
}

export const API_URL: string = requerido('VITE_API_URL', env.VITE_API_URL).replace(/\/$/, '')

export const firebaseConfig = {
  apiKey: requerido('VITE_FIREBASE_API_KEY', env.VITE_FIREBASE_API_KEY),
  authDomain: requerido('VITE_FIREBASE_AUTH_DOMAIN', env.VITE_FIREBASE_AUTH_DOMAIN),
  projectId: requerido('VITE_FIREBASE_PROJECT_ID', env.VITE_FIREBASE_PROJECT_ID),
  appId: env.VITE_FIREBASE_APP_ID ?? '',
}
