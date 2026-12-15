import { computed, ref, watch, type Ref } from 'vue'
import { confirmar, metaRol, useToast } from '@/ui'
import type { RolUsuario } from '@/models/usuario.model'
import type { TesisApiCompleta } from '@/models/tesis.model'
import type { CambiosUsuario, FilaUsuario } from '@/models/vistas.model'
import { useCarreras } from './useCarreras'
import { errorCodigo } from './usuarios.utils'

interface Deps {
  rows: Ref<FilaUsuario[]>
  thesesCache: Ref<TesisApiCompleta[]>
  aplicarCambiosUsuario: (row: FilaUsuario, body: CambiosUsuario) => Promise<boolean>
  alternarActivo: (row: FilaUsuario) => Promise<boolean>
  esUsuarioActual: (row: { id: string }) => boolean
}

/** Edición de un usuario: datos, roles, expedientes en los que participa y activar/desactivar la cuenta. */
export function useUsuarioPerfil({ rows, thesesCache, aplicarCambiosUsuario, alternarActivo, esUsuarioActual }: Deps) {
  const toast = useToast()

  // ── Perfil del usuario ─────────────────────────────────────

  const perfilAbierto = ref(false)
  const perfilId = ref('')
  const nombrePerfil = ref('')
  const correoPerfil = ref('')
  const rolPerfil = ref<string | number | null>(null)
  const codigoPerfil = ref('')
  const areaPerfil = ref('')
  const carreraPerfil = ref<string | number | null>('')
  const mencionPerfil = ref<string | number | null>('')
  const rolesExtraPerfil = ref<RolUsuario[]>([])
  const guardandoPerfil = ref(false)

  const { opcionesMencion } = useCarreras()
  const opcionesMencionPerfil = opcionesMencion(carreraPerfil)

  // Si la mención ya no pertenece a la carrera elegida se descarta (sin tocar nada mientras carga el catálogo).
  watch(carreraPerfil, (carrera) => {
    if (!carrera) {
      mencionPerfil.value = ''
      return
    }
    const opciones = opcionesMencionPerfil.value
    if (opciones.length && !opciones.some((o) => o.value === mencionPerfil.value)) mencionPerfil.value = ''
  })
  // Un universitario no combina roles, y el rol principal no puede repetirse como adicional.
  watch(rolPerfil, (rol) => {
    rolesExtraPerfil.value = rol === 'universitario' ? [] : rolesExtraPerfil.value.filter((r) => r !== rol)
  })

  const opcionesRolExtraPerfil = computed(() =>
    (Object.keys(metaRol) as RolUsuario[])
      .filter((role) => role !== 'universitario' && role !== rolPerfil.value)
      .map((role) => ({ value: role, label: metaRol[role].label })),
  )

  /** Siempre la fila vigente: si se guarda un cambio, el perfil se actualiza solo. */
  const profile = computed(() => rows.value.find((r) => r.id === perfilId.value) ?? null)

  function llenarFormularioPerfil(row: FilaUsuario) {
    nombrePerfil.value = row.name
    correoPerfil.value = row.email
    rolPerfil.value = row.role
    codigoPerfil.value = row.code ?? ''
    areaPerfil.value = row.area === '—' ? '' : row.area
    carreraPerfil.value = row.career ?? ''
    mencionPerfil.value = row.mention ?? ''
    rolesExtraPerfil.value = [...row.rolesSecundarios]
  }

  function abrirPerfil(row: FilaUsuario) {
    perfilId.value = row.id
    llenarFormularioPerfil(row)
    perfilAbierto.value = true
  }

  const etiquetaTutor: Record<string, string> = { asesor: 'Asesor', coasesor: 'Coasesor', metodologo: 'Metodólogo' }

  /** Expedientes en los que participa esta persona, con su papel en cada uno. */
  const tesisPerfil = computed(() => {
    const user = profile.value
    if (!user) return []
    return thesesCache.value.flatMap((t) => {
      const roles: string[] = []
      if (t.estudiante.id === user.id) roles.push('Estudiante')
      const tutor = t.tutores.find((x) => x.id === user.id)
      if (tutor) roles.push(etiquetaTutor[tutor.rol] ?? tutor.rol)
      if (t.jurado.some((x) => x.id === user.id)) roles.push('Tribunal')
      return roles.length ? [{ ...t, relation: roles.join(' · ') }] : []
    })
  })

  const errorCodigoPerfil = computed(() => errorCodigo(codigoPerfil.value))

  /** El correo solo se cambia mientras la cuenta no haya iniciado sesión (después queda ligada a Firebase). */
  const correoPerfilBloqueado = computed(() => Boolean(profile.value?.lastAccess))
  const errorCorreoPerfil = computed(() => {
    const value = correoPerfil.value.trim()
    if (!value || correoPerfilBloqueado.value) return ''
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value) ? '' : 'Correo no válido.'
  })

  /** Solo se envía lo que cambió; el backend no admite vaciar código ni área, pero sí carrera y mención. */
  const cambiosPerfil = computed<CambiosUsuario>(() => {
    const row = profile.value
    if (!row) return {}
    const name = nombrePerfil.value.trim()
    const email = correoPerfil.value.trim().toLowerCase()
    const code = codigoPerfil.value.trim()
    const valorArea = areaPerfil.value.trim()
    const esUniversitario = rolPerfil.value === 'universitario'
    const career = String(carreraPerfil.value ?? '')
    const mention = career ? String(mencionPerfil.value ?? '') : ''
    const extras = esUniversitario ? [] : rolesExtraPerfil.value
    const previos = row.rolesSecundarios
    const extrasCambiaron = extras.length !== previos.length || extras.some((r) => !previos.includes(r))
    return {
      ...(name.length >= 2 && name !== row.name ? { nombre: name } : {}),
      ...(!correoPerfilBloqueado.value && email && email !== row.email.toLowerCase() ? { correo: email } : {}),
      ...(rolPerfil.value && rolPerfil.value !== row.role ? { rol: rolPerfil.value as RolUsuario } : {}),
      ...(code && code !== row.code ? { codigoEstudiante: code } : {}),
      ...(valorArea && valorArea !== row.area ? { area: valorArea } : {}),
      ...(esUniversitario && career !== (row.career ?? '') ? { carrera: career || null } : {}),
      ...(esUniversitario && mention !== (row.mention ?? '') ? { mencion: mention || null } : {}),
      ...(extrasCambiaron ? { rolesExtra: extras } : {}),
    }
  })

  const puedeGuardarPerfil = computed(
    () => !errorCodigoPerfil.value && !errorCorreoPerfil.value && nombrePerfil.value.trim().length >= 2 && Object.keys(cambiosPerfil.value).length > 0,
  )

  async function guardarPerfil() {
    const row = profile.value
    if (!row || !puedeGuardarPerfil.value || guardandoPerfil.value) return
    const cambio = cambiosPerfil.value
    // Cambiar el rol o los roles adicionales cambia lo que la persona puede ver y hacer: se confirma.
    if (cambio.rol || cambio.rolesExtra) {
      const rolNuevo = cambio.rol ? metaRol[cambio.rol].label.toLowerCase() : null
      const confirmado = await confirmar({
        title: '¿Cambiar los roles de esta cuenta?',
        description: rolNuevo
          ? `${row.name} pasará a ser ${rolNuevo}. Sus permisos y su panel cambian desde el próximo ingreso.`
          : `Se actualizan los roles adicionales de ${row.name}.`,
        confirmLabel: 'Cambiar roles',
        tone: 'warning',
        icon: 'user-check',
      })
      if (!confirmado) return
    }
    guardandoPerfil.value = true
    const ok = await aplicarCambiosUsuario(row, cambio)
    guardandoPerfil.value = false
    if (ok) {
      const updated = profile.value
      if (updated) llenarFormularioPerfil(updated)
      perfilAbierto.value = false
      toast.success('Perfil actualizado', { description: updated?.name ?? row.name, icon: 'check-circle' })
    }
  }

  async function alternarActivoPerfil() {
    const row = profile.value
    if (!row || esUsuarioActual(row)) return
    await alternarActivo(row)
  }

  return {
    perfilAbierto,
    profile,
    tesisPerfil,
    nombrePerfil,
    correoPerfil,
    correoPerfilBloqueado,
    errorCorreoPerfil,
    rolPerfil,
    codigoPerfil,
    areaPerfil,
    carreraPerfil,
    mencionPerfil,
    rolesExtraPerfil,
    opcionesMencionPerfil,
    opcionesRolExtraPerfil,
    errorCodigoPerfil,
    guardandoPerfil,
    puedeGuardarPerfil,
    abrirPerfil,
    guardarPerfil,
    alternarActivoPerfil,
  }
}
