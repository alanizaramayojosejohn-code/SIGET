import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { mensajeErrorApi } from '@/lib/mensajeErrorApi'
import { guardarRolActivo, leerRolActivo } from '@/lib/rolActivo'
import type { UsuarioSesion, RolUsuario } from '@/models/usuario.model'
import { cambiarPassword as cambiarPasswordApi, obtenerPerfil } from '@/services/auth.service'
import { useAsesorStore } from '@/stores/asesor'
import { useEstudianteStore } from '@/stores/estudiante'
import { useJuradoStore } from '@/stores/jurado'

export type { UsuarioSesion } from '@/models/usuario.model'

export const useAuthStore = defineStore('auth', () => {
  const user = ref<UsuarioSesion | null>(null)
  const estaAutenticado = computed(() => user.value !== null)

  /** Con varios roles, hay que elegir con cuál se actúa antes de entrar a cualquier pantalla. */
  const rolActivo = ref<RolUsuario | null>(null)
  const requiereElegirRol = computed(
    () => !!user.value && user.value.roles.length > 1 && rolActivo.value === null,
  )
  /** Pantalla de inicio: el panel del rol activo, o el selector si aún no se eligió. */
  const homePath = computed(() => (requiereElegirRol.value ? '/elegir-rol' : `/${user.value?.rol ?? 'login'}`))

  // ── Con backend (Firebase + API) ─────────────────────────────

  /** Lo que se carga al entrar según el rol. */
  async function cargarDatosPorRol() {
    if (user.value?.rol === 'universitario') {
      const estudiante = useEstudianteStore()
      await Promise.all([estudiante.cargarTareas(), estudiante.cargarTesis(), estudiante.cargarAgenda()])
    }
    else if (user.value?.rol === 'docente') await useAsesorStore().cargar(user.value.id)
    else if (user.value?.rol === 'jurado') await useJuradoStore().cargar(user.value)
  }

  /** Perfil del backend para la sesión de Firebase activa; cierra la sesión si el backend la rechaza. */
  async function cargarPerfil() {
    const firebase = await import('@/lib/firebase')
    try {
      const data = await obtenerPerfil()
      user.value = {
        id: data.id,
        nombre: data.nombre,
        correo: data.correo,
        rol: data.rol,
        roles: data.roles?.length ? data.roles : [data.rol],
        debeCambiarPassword: data.debeCambiarPassword,
      }
    } catch (error) {
      await firebase.cerrarSesionFirebase().catch(() => undefined)
      user.value = null
      throw new Error(mensajeErrorApi(error, 'No se pudo cargar tu perfil.'))
    }
    // El rol de la pestaña se conserva solo si sigue siendo uno de los de la cuenta.
    const guardado = leerRolActivo()
    const roles = user.value.roles
    rolActivo.value = roles.length === 1 ? roles[0]! : guardado && roles.includes(guardado) ? guardado : null
    guardarRolActivo(rolActivo.value)
    if (rolActivo.value) user.value.rol = rolActivo.value

    // Con contraseña provisional la API rechaza todo lo demás: se carga al cambiarla.
    // Con varios roles, se carga al elegir uno.
    if (!user.value.debeCambiarPassword && !requiereElegirRol.value) await cargarDatosPorRol()
  }

  let initPromise: Promise<void> | null = null

  /** Restaura la sesión al abrir la aplicación. El router lo espera antes de decidir adónde ir. */
  function init(): Promise<void> {
    initPromise ??= (async () => {
      const firebase = await import('@/lib/firebase')
      await firebase.autenticacionLista()
      if (firebase.haySesion()) await cargarPerfil().catch(() => undefined)

      // Si la sesión se cierra desde otra pestaña, esta también sale.
      firebase.alCambiarSesion((active) => {
        if (!active && user.value) user.value = null
      })
    })()
    return initPromise
  }

  /** Un inicio de sesión nuevo siempre vuelve a preguntar el rol (si hay más de uno). */
  async function iniciarSesionConCorreo(email: string, password: string) {
    guardarRolActivo(null)
    const firebase = await import('@/lib/firebase')
    await firebase.iniciarSesionConCorreo(email, password)
    await cargarPerfil()
  }

  async function iniciarSesionConGoogle() {
    guardarRolActivo(null)
    const firebase = await import('@/lib/firebase')
    await firebase.iniciarSesionConGoogle()
    await cargarPerfil()
  }

  /** Cambia la contraseña provisional; como Firebase cierra las sesiones al cambiarla, se vuelve a ingresar. */
  async function changePassword(newPassword: string) {
    const email = user.value?.correo
    await cambiarPasswordApi(newPassword)
    if (email) {
      const firebase = await import('@/lib/firebase')
      await firebase.iniciarSesionConCorreo(email, newPassword)
    }
    await cargarPerfil()
  }

  /**
   * Cambio voluntario de contraseña desde el perfil: primero se comprueba la actual volviendo a
   * ingresar con ella, para que una sesión abierta en otro equipo no baste para cambiarla.
   */
  async function changeOwnPassword(currentPassword: string, newPassword: string) {
    const email = user.value?.correo
    if (!email) return
    const firebase = await import('@/lib/firebase')
    await firebase.iniciarSesionConCorreo(email, currentPassword)
    await changePassword(newPassword)
  }

  /** Elige (o cambia) el rol con el que se actúa; recarga los datos propios de ese rol. */
  async function elegirRol(role: RolUsuario) {
    if (!user.value || !user.value.roles.includes(role)) return
    useEstudianteStore().reiniciar()
    useAsesorStore().reiniciar()
    useJuradoStore().reiniciar()
    rolActivo.value = role
    guardarRolActivo(role)
    user.value = { ...user.value, rol: role }
    await cargarDatosPorRol()
  }

  async function logout() {
    user.value = null
    rolActivo.value = null
    guardarRolActivo(null)
    useEstudianteStore().reiniciar()
    useAsesorStore().reiniciar()
    useJuradoStore().reiniciar()
    const firebase = await import('@/lib/firebase')
    await firebase.cerrarSesionFirebase().catch(() => undefined)
  }

  return {
    user,
    estaAutenticado,
    requiereElegirRol,
    homePath,
    elegirRol,
    changeOwnPassword,
    init,
    iniciarSesionConCorreo,
    iniciarSesionConGoogle,
    changePassword,
    logout,
  }
})
