import { initializeApp, type FirebaseApp } from 'firebase/app'
import {
  GoogleAuthProvider,
  getAuth,
  onIdTokenChanged,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  type Auth,
} from 'firebase/auth'
import { firebaseConfig } from './config'

let app: FirebaseApp | null = null
let auth: Auth | null = null

function obtenerAutenticacionFirebase(): Auth {
  if (!auth) {
    app = initializeApp(firebaseConfig)
    auth = getAuth(app)
  }
  return auth
}

/** Espera a que Firebase termine de restaurar la sesión guardada en el navegador. */
export async function autenticacionLista(): Promise<void> {
  await obtenerAutenticacionFirebase().authStateReady()
}

export const haySesion = () => obtenerAutenticacionFirebase().currentUser !== null

/** ID token vigente (Firebase lo renueva solo); `null` si no hay sesión. */
export async function obtenerIdToken(): Promise<string | null> {
  const user = obtenerAutenticacionFirebase().currentUser
  return user ? user.getIdToken() : null
}

export async function iniciarSesionConCorreo(email: string, password: string): Promise<void> {
  await signInWithEmailAndPassword(obtenerAutenticacionFirebase(), email, password)
}

export async function iniciarSesionConGoogle(): Promise<void> {
  const provider = new GoogleAuthProvider()
  provider.setCustomParameters({ prompt: 'select_account' })
  await signInWithPopup(obtenerAutenticacionFirebase(), provider)
}

export async function cerrarSesionFirebase(): Promise<void> {
  await signOut(obtenerAutenticacionFirebase())
}

/** Avisa cuando la sesión de Firebase cambia (p. ej. se cierra desde otra pestaña). */
export function alCambiarSesion(callback: (active: boolean) => void): () => void {
  return onIdTokenChanged(obtenerAutenticacionFirebase(), (user) => callback(user !== null))
}

/** Mensaje legible para un error de Firebase Auth; `null` si no hay que avisar (p. ej. cerró la ventana). */
export function mensajeErrorFirebase(error: unknown): string | null {
  const code = (error as { code?: string } | null)?.code ?? ''
  switch (code) {
    case 'auth/popup-closed-by-user':
    case 'auth/cancelled-popup-request':
      return null
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
    case 'auth/invalid-email':
      return 'Correo o contraseña incorrectos.'
    case 'auth/too-many-requests':
      return 'Demasiados intentos. Espera unos minutos e inténtalo de nuevo.'
    case 'auth/user-disabled':
      return 'Tu cuenta está desactivada.'
    case 'auth/network-request-failed':
      return 'Sin conexión. Revisa tu internet e inténtalo de nuevo.'
    case 'auth/popup-blocked':
      return 'El navegador bloqueó la ventana de Google. Permite las ventanas emergentes.'
    default:
      return 'No se pudo iniciar sesión. Inténtalo de nuevo.'
  }
}
