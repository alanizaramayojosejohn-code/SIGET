import { computed, ref, watch, type Ref } from 'vue'
import { confirmar, roleMeta, useToast } from '@/ui'
import type { UserRole } from '@/models/usuario.model'
import type { TesisApiCompleta } from '@/models/tesis.model'
import type { UserPatch, UserRow } from '@/models/vistas.model'
import { useCarreras } from './useCarreras'
import { errorCodigo } from './usuarios.utils'

interface Deps {
  rows: Ref<UserRow[]>
  thesesCache: Ref<TesisApiCompleta[]>
  patchUser: (row: UserRow, body: UserPatch) => Promise<boolean>
  toggleActive: (row: UserRow) => Promise<boolean>
  isCurrentUser: (row: { id: string }) => boolean
}

/** Edición de un usuario: datos, roles, expedientes en los que participa y activar/desactivar la cuenta. */
export function useUsuarioPerfil({ rows, thesesCache, patchUser, toggleActive, isCurrentUser }: Deps) {
  const toast = useToast()

  // ── Perfil del usuario ─────────────────────────────────────

  const profileOpen = ref(false)
  const profileId = ref('')
  const profileName = ref('')
  const profileEmail = ref('')
  const profileRole = ref<string | number | null>(null)
  const profileCode = ref('')
  const profileArea = ref('')
  const profileCareer = ref<string | number | null>('')
  const profileMention = ref<string | number | null>('')
  const profileExtraRoles = ref<UserRole[]>([])
  const profileSaving = ref(false)

  const { mencionOptions } = useCarreras()
  const profileMentionOptions = mencionOptions(profileCareer)

  // Si la mención ya no pertenece a la carrera elegida se descarta (sin tocar nada mientras carga el catálogo).
  watch(profileCareer, (carrera) => {
    if (!carrera) {
      profileMention.value = ''
      return
    }
    const opciones = profileMentionOptions.value
    if (opciones.length && !opciones.some((o) => o.value === profileMention.value)) profileMention.value = ''
  })
  // Un universitario no combina roles, y el rol principal no puede repetirse como adicional.
  watch(profileRole, (rol) => {
    profileExtraRoles.value = rol === 'universitario' ? [] : profileExtraRoles.value.filter((r) => r !== rol)
  })

  const profileExtraRoleOptions = computed(() =>
    (Object.keys(roleMeta) as UserRole[])
      .filter((role) => role !== 'universitario' && role !== profileRole.value)
      .map((role) => ({ value: role, label: roleMeta[role].label })),
  )

  /** Siempre la fila vigente: si se guarda un cambio, el perfil se actualiza solo. */
  const profile = computed(() => rows.value.find((r) => r.id === profileId.value) ?? null)

  function fillProfileForm(row: UserRow) {
    profileName.value = row.name
    profileEmail.value = row.email
    profileRole.value = row.role
    profileCode.value = row.code ?? ''
    profileArea.value = row.area === '—' ? '' : row.area
    profileCareer.value = row.career ?? ''
    profileMention.value = row.mention ?? ''
    profileExtraRoles.value = [...row.secondaryRoles]
  }

  function openProfile(row: UserRow) {
    profileId.value = row.id
    fillProfileForm(row)
    profileOpen.value = true
  }

  const tutorLabel: Record<string, string> = { asesor: 'Asesor', coasesor: 'Coasesor', metodologo: 'Metodólogo' }

  /** Expedientes en los que participa esta persona, con su papel en cada uno. */
  const profileTheses = computed(() => {
    const user = profile.value
    if (!user) return []
    return thesesCache.value.flatMap((t) => {
      const roles: string[] = []
      if (t.estudiante.id === user.id) roles.push('Estudiante')
      const tutor = t.tutores.find((x) => x.id === user.id)
      if (tutor) roles.push(tutorLabel[tutor.rol] ?? tutor.rol)
      if (t.jurado.some((x) => x.id === user.id)) roles.push('Tribunal')
      return roles.length ? [{ ...t, relation: roles.join(' · ') }] : []
    })
  })

  const profileCodeError = computed(() => errorCodigo(profileCode.value))

  /** El correo solo se cambia mientras la cuenta no haya iniciado sesión (después queda ligada a Firebase). */
  const profileEmailLocked = computed(() => Boolean(profile.value?.lastAccess))
  const profileEmailError = computed(() => {
    const value = profileEmail.value.trim()
    if (!value || profileEmailLocked.value) return ''
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value) ? '' : 'Correo no válido.'
  })

  /** Solo se envía lo que cambió; el backend no admite vaciar código ni área, pero sí carrera y mención. */
  const profilePatch = computed<UserPatch>(() => {
    const row = profile.value
    if (!row) return {}
    const name = profileName.value.trim()
    const email = profileEmail.value.trim().toLowerCase()
    const code = profileCode.value.trim()
    const areaValue = profileArea.value.trim()
    const esUniversitario = profileRole.value === 'universitario'
    const career = String(profileCareer.value ?? '')
    const mention = career ? String(profileMention.value ?? '') : ''
    const extras = esUniversitario ? [] : profileExtraRoles.value
    const previos = row.secondaryRoles
    const extrasCambiaron = extras.length !== previos.length || extras.some((r) => !previos.includes(r))
    return {
      ...(name.length >= 2 && name !== row.name ? { name } : {}),
      ...(!profileEmailLocked.value && email && email !== row.email.toLowerCase() ? { email } : {}),
      ...(profileRole.value && profileRole.value !== row.role ? { role: profileRole.value as UserRole } : {}),
      ...(code && code !== row.code ? { studentCode: code } : {}),
      ...(areaValue && areaValue !== row.area ? { area: areaValue } : {}),
      ...(esUniversitario && career !== (row.career ?? '') ? { career: career || null } : {}),
      ...(esUniversitario && mention !== (row.mention ?? '') ? { mention: mention || null } : {}),
      ...(extrasCambiaron ? { extraRoles: extras } : {}),
    }
  })

  const canSaveProfile = computed(
    () => !profileCodeError.value && !profileEmailError.value && profileName.value.trim().length >= 2 && Object.keys(profilePatch.value).length > 0,
  )

  async function saveProfile() {
    const row = profile.value
    if (!row || !canSaveProfile.value || profileSaving.value) return
    const cambio = profilePatch.value
    // Cambiar el rol o los roles adicionales cambia lo que la persona puede ver y hacer: se confirma.
    if (cambio.role || cambio.extraRoles) {
      const rolNuevo = cambio.role ? roleMeta[cambio.role].label.toLowerCase() : null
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
    profileSaving.value = true
    const ok = await patchUser(row, cambio)
    profileSaving.value = false
    if (ok) {
      const updated = profile.value
      if (updated) fillProfileForm(updated)
      profileOpen.value = false
      toast.success('Perfil actualizado', { description: updated?.name ?? row.name, icon: 'check-circle' })
    }
  }

  async function toggleProfileActive() {
    const row = profile.value
    if (!row || isCurrentUser(row)) return
    await toggleActive(row)
  }

  return {
    profileOpen,
    profile,
    profileTheses,
    profileName,
    profileEmail,
    profileEmailLocked,
    profileEmailError,
    profileRole,
    profileCode,
    profileArea,
    profileCareer,
    profileMention,
    profileExtraRoles,
    profileMentionOptions,
    profileExtraRoleOptions,
    profileCodeError,
    profileSaving,
    canSaveProfile,
    openProfile,
    saveProfile,
    toggleProfileActive,
  }
}
