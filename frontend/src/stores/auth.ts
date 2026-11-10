import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { api, apiErrorMessage } from '@/lib/api'
import { backendEnabled } from '@/lib/config'
import type { UserRole } from '@/ui'
import { useAsesorStore } from '@/stores/asesor'
import { useEstudianteStore } from '@/stores/estudiante'
import { useJuradoStore } from '@/stores/jurado'

export interface AuthUser {
  id?: string
  name: string
  email: string
  role: UserRole
  /** Cuenta creada en lote: debe cambiar su contraseña provisional antes de usar el sistema. */
  mustChangePassword?: boolean
  studentCode?: string | null
  area?: string | null
  lastAccessAt?: string | null
  createdAt?: string
}

const STORAGE_KEY = 'siget.auth.user'

/**
 * Cuentas simuladas para el modo demostración (sin backend): una por rol, para poder explorar
 * cada panel. El rol se elige en `/login`. Con backend, el rol lo define la cuenta real.
 */
const SIMULATED_USERS: Record<UserRole, AuthUser> = {
  universitario: {
    name: 'Diego Mamani Peralta',
    email: 'diego.mamani@sistemas.edu.bo',
    role: 'universitario',
  },
  docente: {
    name: 'Mg. Carla Meneses Villar',
    email: 'carla.meneses@sistemas.edu.bo',
    role: 'docente',
  },
  jurado: {
    name: 'Dr. Raúl Ticona Flores',
    email: 'raul.ticona@sistemas.edu.bo',
    role: 'jurado',
  },
  administrador: {
    name: 'Mg. José Alaniz Ramayo',
    email: 'jose.alaniz@sistemas.edu.bo',
    role: 'administrador',
  },
}

function readStoredUser(): AuthUser | null {
  // Con backend la sesión la restaura Firebase; no se confía en lo guardado en el navegador.
  if (backendEnabled) return null
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    return raw ? (JSON.parse(raw) as AuthUser) : null
  } catch {
    return null
  }
}

export const useAuthStore = defineStore('auth', () => {
  const user = ref<AuthUser | null>(readStoredUser())
  const isAuthenticated = computed(() => user.value !== null)

  function persist() {
    if (backendEnabled) return
    if (user.value) localStorage.setItem(STORAGE_KEY, JSON.stringify(user.value))
    else localStorage.removeItem(STORAGE_KEY)
  }

  // ── Modo demostración ────────────────────────────────────────

  /** Simulado: cualquier correo/contraseña no vacíos autentican con la cuenta del rol elegido. */
  function loginWithEmail(email: string, role: UserRole) {
    user.value = { ...SIMULATED_USERS[role], email }
    persist()
  }

  function loginWithGoogle(role: UserRole) {
    user.value = { ...SIMULATED_USERS[role] }
    persist()
  }

  // ── Con backend (Firebase + API) ─────────────────────────────

  /** Lo que se carga al entrar según el rol. */
  async function loadRoleData() {
    if (user.value?.role === 'universitario') {
      const estudiante = useEstudianteStore()
      await Promise.all([estudiante.cargarTareas(), estudiante.cargarTesis(), estudiante.cargarAgenda()])
    }
    else if (user.value?.role === 'docente') await useAsesorStore().cargar(user.value.id)
    else if (user.value?.role === 'jurado') await useJuradoStore().cargar(user.value)
  }

  /** Perfil del backend para la sesión de Firebase activa; cierra la sesión si el backend la rechaza. */
  async function loadProfile() {
    const firebase = await import('@/lib/firebase')
    try {
      const { data } = await api.get<AuthUser>('/auth/me')
      user.value = {
        id: data.id,
        name: data.name,
        email: data.email,
        role: data.role,
        mustChangePassword: data.mustChangePassword,
      }
    } catch (error) {
      await firebase.signOutFirebase().catch(() => undefined)
      user.value = null
      throw new Error(apiErrorMessage(error, 'No se pudo cargar tu perfil.'))
    }
    // Con contraseña provisional la API rechaza todo lo demás: se carga al cambiarla.
    if (!user.value?.mustChangePassword) await loadRoleData()
  }

  let initPromise: Promise<void> | null = null

  /** Restaura la sesión al abrir la aplicación. El router lo espera antes de decidir adónde ir. */
  function init(): Promise<void> {
    if (!backendEnabled) return Promise.resolve()
    initPromise ??= (async () => {
      const firebase = await import('@/lib/firebase')
      await firebase.authReady()
      if (firebase.hasSession()) await loadProfile().catch(() => undefined)

      // Si la sesión se cierra desde otra pestaña, esta también sale.
      firebase.onSessionChange((active) => {
        if (!active && user.value) user.value = null
      })
    })()
    return initPromise
  }

  async function signInWithEmail(email: string, password: string) {
    const firebase = await import('@/lib/firebase')
    await firebase.signInWithEmail(email, password)
    await loadProfile()
  }

  async function signInWithGoogle() {
    const firebase = await import('@/lib/firebase')
    await firebase.signInWithGoogle()
    await loadProfile()
  }

  /** Cambia la contraseña provisional; como Firebase cierra las sesiones al cambiarla, se vuelve a ingresar. */
  async function changePassword(newPassword: string) {
    const email = user.value?.email
    await api.post('/auth/password', { newPassword })
    if (email) {
      const firebase = await import('@/lib/firebase')
      await firebase.signInWithEmail(email, newPassword)
    }
    await loadProfile()
  }

  /**
   * Cambio voluntario de contraseña desde el perfil: primero se comprueba la actual volviendo a
   * ingresar con ella, para que una sesión abierta en otro equipo no baste para cambiarla.
   */
  async function changeOwnPassword(currentPassword: string, newPassword: string) {
    const email = user.value?.email
    if (!email) return
    const firebase = await import('@/lib/firebase')
    await firebase.signInWithEmail(email, currentPassword)
    await changePassword(newPassword)
  }

  async function logout() {
    user.value = null
    persist()
    if (backendEnabled) {
      useEstudianteStore().reiniciar()
      useAsesorStore().reiniciar()
      useJuradoStore().reiniciar()
      const firebase = await import('@/lib/firebase')
      await firebase.signOutFirebase().catch(() => undefined)
    }
  }

  return {
    user,
    isAuthenticated,
    changeOwnPassword,
    init,
    loginWithEmail,
    loginWithGoogle,
    signInWithEmail,
    signInWithGoogle,
    changePassword,
    logout,
  }
})
