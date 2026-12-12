import { computed, ref, type Ref } from 'vue'
import { useToast } from '@/ui'
import type { UserRole } from '@/models/usuario.model'
import type { TesisApiCompleta } from '@/models/tesis.model'
import type { UserPatch, UserRow } from '@/models/vistas.model'
import { errorCodigo } from './usuarios.utils'

interface Deps {
  rows: Ref<UserRow[]>
  thesesCache: Ref<TesisApiCompleta[]>
  patchUser: (row: UserRow, body: UserPatch) => Promise<boolean>
  isCurrentUser: (row: { id: string }) => boolean
}

/** Perfil de un usuario: sus expedientes, edición de datos y activar/desactivar la cuenta. */
export function useUsuarioPerfil({ rows, thesesCache, patchUser, isCurrentUser }: Deps) {
  const toast = useToast()

  // ── Perfil del usuario ─────────────────────────────────────

  const profileOpen = ref(false)
  const profileId = ref('')
  const profileName = ref('')
  const profileRole = ref<string | number | null>(null)
  const profileCode = ref('')
  const profileArea = ref('')
  const profileSaving = ref(false)

  /** Siempre la fila vigente: si se guarda un cambio, el perfil se actualiza solo. */
  const profile = computed(() => rows.value.find((r) => r.id === profileId.value) ?? null)

  function fillProfileForm(row: UserRow) {
    profileName.value = row.name
    profileRole.value = row.role
    profileCode.value = row.code ?? ''
    profileArea.value = row.area === '—' ? '' : row.area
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
      const juror = t.jurado.find((x) => x.id === user.id)
      if (juror) roles.push(`Jurado (${juror.rol})`)
      return roles.length ? [{ ...t, relation: roles.join(' · ') }] : []
    })
  })

  const profileCodeError = computed(() => errorCodigo(profileCode.value))

  /** Solo se envía lo que cambió; el backend no admite vaciar código ni área. */
  const profilePatch = computed<UserPatch>(() => {
    const row = profile.value
    if (!row) return {}
    const name = profileName.value.trim()
    const code = profileCode.value.trim()
    const areaValue = profileArea.value.trim()
    return {
      ...(name.length >= 2 && name !== row.name ? { name } : {}),
      ...(profileRole.value && profileRole.value !== row.role ? { role: profileRole.value as UserRole } : {}),
      ...(code && code !== row.code ? { studentCode: code } : {}),
      ...(areaValue && areaValue !== row.area ? { area: areaValue } : {}),
    }
  })

  const canSaveProfile = computed(
    () => !profileCodeError.value && profileName.value.trim().length >= 2 && Object.keys(profilePatch.value).length > 0,
  )

  async function saveProfile() {
    const row = profile.value
    if (!row || !canSaveProfile.value || profileSaving.value) return
    profileSaving.value = true
    const ok = await patchUser(row, profilePatch.value)
    profileSaving.value = false
    if (ok) {
      const updated = profile.value
      if (updated) fillProfileForm(updated)
      toast.success('Perfil actualizado', { description: updated?.name ?? row.name, icon: 'check-circle' })
    }
  }

  async function toggleProfileActive() {
    const row = profile.value
    if (!row || isCurrentUser(row)) return
    const active = row.status === 'inactivo'
    if (await patchUser(row, { active })) {
      toast[active ? 'success' : 'warning'](active ? 'Cuenta activada' : 'Cuenta desactivada', {
        description: row.name,
        icon: active ? 'check-circle' : 'lock',
      })
    }
  }

  return {
    profileOpen,
    profile,
    profileTheses,
    profileName,
    profileRole,
    profileCode,
    profileArea,
    profileCodeError,
    profileSaving,
    canSaveProfile,
    openProfile,
    saveProfile,
    toggleProfileActive,
  }
}
