import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import type { UserRole } from '@/ui'

export interface AuthUser {
  name: string
  email: string
  role: UserRole
}

const STORAGE_KEY = 'siget.auth.user'

/**
 * Cuentas simuladas mientras no hay backend: una por rol, para poder explorar cada
 * panel sin un sistema de permisos real. El rol se elige en `/login`.
 */
const SIMULATED_USERS: Record<UserRole, AuthUser> = {
  universitario: {
    name: 'Diego Mamani Peralta',
    email: 'diego.mamani@siget.edu.pe',
    role: 'universitario',
  },
  docente: {
    name: 'Mg. Carla Meneses Villar',
    email: 'carla.meneses@siget.edu.pe',
    role: 'docente',
  },
  jurado: {
    name: 'Dr. Raúl Ticona Flores',
    email: 'raul.ticona@siget.edu.pe',
    role: 'jurado',
  },
  administrador: {
    name: 'Mg. José Alaniz Ramayo',
    email: 'jose.alaniz@siget.edu.pe',
    role: 'administrador',
  },
}

function readStoredUser(): AuthUser | null {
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
    if (user.value) localStorage.setItem(STORAGE_KEY, JSON.stringify(user.value))
    else localStorage.removeItem(STORAGE_KEY)
  }

  /** Simulado: cualquier correo/contraseña no vacíos autentican con la cuenta del rol elegido. */
  function loginWithEmail(email: string, role: UserRole) {
    user.value = { ...SIMULATED_USERS[role], email }
    persist()
  }

  function loginWithGoogle(role: UserRole) {
    user.value = { ...SIMULATED_USERS[role] }
    persist()
  }

  function logout() {
    user.value = null
    persist()
  }

  return { user, isAuthenticated, loginWithEmail, loginWithGoogle, logout }
})
