import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { apiErrorMessage } from '@/lib/apiErrorMessage'
import type { AuthUser } from '@/models/usuario.model'
import { cambiarPassword as cambiarPasswordApi, obtenerPerfil } from '@/services/auth.service'
import { useAsesorStore } from '@/stores/asesor'
import { useEstudianteStore } from '@/stores/estudiante'
import { useJuradoStore } from '@/stores/jurado'

export type { AuthUser } from '@/models/usuario.model'

export const useAuthStore = defineStore('auth', () => {
  const user = ref<AuthUser | null>(null)
  const isAuthenticated = computed(() => user.value !== null)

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
      const data = await obtenerPerfil()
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
    await cambiarPasswordApi(newPassword)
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
    useEstudianteStore().reiniciar()
    useAsesorStore().reiniciar()
    useJuradoStore().reiniciar()
    const firebase = await import('@/lib/firebase')
    await firebase.signOutFirebase().catch(() => undefined)
  }

  return {
    user,
    isAuthenticated,
    changeOwnPassword,
    init,
    signInWithEmail,
    signInWithGoogle,
    changePassword,
    logout,
  }
})
