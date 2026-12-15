import { computed, ref, watch } from 'vue'
import { mensajeErrorApi } from '@/lib/mensajeErrorApi'
import { crearUsuario } from '@/services/usuarios.service'
import { metaRol, useToast, type SelectOption } from '@/ui'
import type { RolUsuario } from '@/models/usuario.model'
import { useCarreras } from './useCarreras'
import { errorCodigo } from './usuarios.utils'

interface Deps {
  cargarUsuarios: (forzar?: boolean) => Promise<unknown>
}

/** Alta de un usuario (pre-registro) y apertura de la importación masiva. */
export function useUsuarioAlta({ cargarUsuarios }: Deps) {
  const toast = useToast()

  // ── Crear usuario (pre-registro) ───────────────────────────

  const importacionAbierta = ref(false)
  const creacionAbierta = ref(false)
  const guardandoNuevo = ref(false)
  const nombreNuevo = ref('')
  const correoNuevo = ref('')
  const rolNuevo = ref<string | number | null>('universitario')
  const codigoNuevo = ref('')
  const areaNueva = ref('')
  const carreraNueva = ref<string | number | null>('')
  const mencionNueva = ref<string | number | null>('')
  const rolesExtraNuevo = ref<RolUsuario[]>([])

  const { opcionesCarrera, opcionesMencion } = useCarreras()
  const opcionesMencionNueva = opcionesMencion(carreraNueva)

  // La mención depende de la carrera: al cambiarla se descarta la anterior.
  watch(carreraNueva, () => {
    mencionNueva.value = ''
  })
  // Un universitario no combina roles, y el rol principal no puede repetirse como adicional.
  watch(rolNuevo, (rol) => {
    rolesExtraNuevo.value = rol === 'universitario' ? [] : rolesExtraNuevo.value.filter((r) => r !== rol)
  })

  const opcionesRol: SelectOption[] = (Object.keys(metaRol) as RolUsuario[]).map((role) => ({
    value: role,
    label: metaRol[role].label,
  }))

  /** Roles que se pueden sumar al principal (el estudiante no combina roles). */
  const opcionesRolExtraNuevo = computed(() =>
    (Object.keys(metaRol) as RolUsuario[])
      .filter((role) => role !== 'universitario' && role !== rolNuevo.value)
      .map((role) => ({ value: role, label: metaRol[role].label })),
  )

  const errorCorreoNuevo = computed(() => {
    const email = correoNuevo.value.trim()
    return email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? 'Escribe un correo válido.' : ''
  })
  const errorCodigoNuevo = computed(() => errorCodigo(codigoNuevo.value))

  const puedeCrear = computed(
    () =>
      nombreNuevo.value.trim().length >= 2 &&
      Boolean(correoNuevo.value.trim()) &&
      !errorCorreoNuevo.value &&
      !errorCodigoNuevo.value &&
      Boolean(rolNuevo.value),
  )

  function abrirCreacion() {
    nombreNuevo.value = ''
    correoNuevo.value = ''
    rolNuevo.value = 'universitario'
    codigoNuevo.value = ''
    areaNueva.value = ''
    carreraNueva.value = ''
    mencionNueva.value = ''
    rolesExtraNuevo.value = []
    creacionAbierta.value = true
  }

  async function guardarCreacion() {
    if (!puedeCrear.value || guardandoNuevo.value) return
    const role = rolNuevo.value as RolUsuario
    const name = nombreNuevo.value.trim()
    const email = correoNuevo.value.trim().toLowerCase()
    const code = codigoNuevo.value.trim()
    const area = areaNueva.value.trim()
    const career = String(carreraNueva.value ?? '')
    const mention = String(mencionNueva.value ?? '')

    guardandoNuevo.value = true
    try {
      await crearUsuario({
        nombre: name,
        correo: email,
        rol: role,
        ...(code && role === 'universitario' ? { codigoEstudiante: code } : {}),
        ...(area ? { area } : {}),
        ...(role === 'universitario' && career ? { carrera: career } : {}),
        ...(role === 'universitario' && career && mention ? { mencion: mention } : {}),
        ...(role !== 'universitario' && rolesExtraNuevo.value.length ? { rolesExtra: rolesExtraNuevo.value } : {}),
      })
    } catch (error) {
      toast.error('No se pudo crear el usuario', { description: mensajeErrorApi(error), icon: 'x-circle' })
      return
    } finally {
      guardandoNuevo.value = false
    }
    await cargarUsuarios(true)

    creacionAbierta.value = false
    toast.success('Usuario creado', {
      description: `${name} entrará con ${email} y tendrá el rol de ${metaRol[role].label.toLowerCase()}.`,
      icon: 'user-plus',
    })
  }

  return {
    importacionAbierta,
    creacionAbierta,
    guardandoNuevo,
    nombreNuevo,
    correoNuevo,
    rolNuevo,
    codigoNuevo,
    areaNueva,
    carreraNueva,
    mencionNueva,
    rolesExtraNuevo,
    opcionesCarrera,
    opcionesMencionNueva,
    opcionesRolExtraNuevo,
    opcionesRol,
    errorCorreoNuevo,
    errorCodigoNuevo,
    puedeCrear,
    abrirCreacion,
    guardarCreacion,
  }
}
