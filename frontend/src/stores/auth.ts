import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { apiErrorMessage } from '@/lib/apiErrorMessage'
import { guardarRolActivo, leerRolActivo } from '@/lib/rolActivo'
import type { AuthUser, UserRole } from '@/models/usuario.model'
import { cambiarPassword as cambiarPasswordApi, obtenerPerfil } from '@/services/auth.service'
import { useAsesorStore } from '@/stores/asesor'
import { useEstudianteStore } from '@/stores/estudiante'
import { useJuradoStore } from '@/stores/jurado'

export type { AuthUser } from '@/models/usuario.model'

export const useAuthStore = defineStore('auth', () => {
  const user = ref<AuthUser | null>(null)
  const isAuthenticated = computed(() => user.value !== null)

  /** Con varios roles, hay que elegir con cuál se actúa antes de entrar a cualquier pantalla. */
  const rolActivo = ref<UserRole | null>(null)
  const needsRoleSelection = computed(
    () => !!user.value && user.value.roles.length > 1 && rolActivo.value === null,
  )
  /** Pantalla de inicio: el panel del rol activo, o el selector si aún no se eligió. */
  const homePath = computed(() => (needsRoleSelection.value ? '/elegir-rol' : `/${user.value?.role ?? 'login'}`))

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
        roles: data.roles?.length ? data.roles : [data.role],
        mustChangePassword: data.mustChangePassword,
      }
    } catch (error) {
      await firebase.signOutFirebase().catch(() => undefined)
      user.value = null
      throw new Error(apiErrorMessage(error, 'No se pudo cargar tu perfil.'))
    }
    // El rol de la pestaña se conserva solo si sigue siendo uno de los de la cuenta.
    const guardado = leerRolActivo()
    const roles = user.value.roles
    rolActivo.value = roles.length === 1 ? roles[0]! : guardado && roles.includes(guardado) ? guardado : null
    guardarRolActivo(rolActivo.value)
    if (rolActivo.value) user.value.role = rolActivo.value

    // Con contraseña provisional la API rechaza todo lo demás: se carga al cambiarla.
    // Con varios roles, se carga al elegir uno.
    if (!user.value.mustChangePassword && !needsRoleSelection.value) await loadRoleData()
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

  /** Un inicio de sesión nuevo siempre vuelve a preguntar el rol (si hay más de uno). */
  async function signInWithEmail(email: string, password: string) {
    guardarRolActivo(null)
    const firebase = await import('@/lib/firebase')
    await firebase.signInWithEmail(email, password)
    await loadProfile()
  }

  async function signInWithGoogle() {
    guardarRolActivo(null)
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

  /** Elige (o cambia) el rol con el que se actúa; recarga los datos propios de ese rol. */
  async function selectRole(role: UserRole) {
    if (!user.value || !user.value.roles.includes(role)) return
    useEstudianteStore().reiniciar()
    useAsesorStore().reiniciar()
    useJuradoStore().reiniciar()
    rolActivo.value = role
    guardarRolActivo(role)
    user.value = { ...user.value, role }
    await loadRoleData()
  }

  async function logout() {
    user.value = null
    rolActivo.value = null
    guardarRolActivo(null)
    useEstudianteStore().reiniciar()
    useAsesorStore().reiniciar()
    useJuradoStore().reiniciar()
    const firebase = await import('@/lib/firebase')
    await firebase.signOutFirebase().catch(() => undefined)
  }

  return {
    user,
    isAuthenticated,
    needsRoleSelection,
    homePath,
    selectRole,
    changeOwnPassword,
    init,
    signInWithEmail,
    signInWithGoogle,
    changePassword,
    logout,
  }
})
