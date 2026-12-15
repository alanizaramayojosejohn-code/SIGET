import { computed, ref, watch } from 'vue'
import { apiErrorMessage } from '@/lib/apiErrorMessage'
import { crearUsuario } from '@/services/usuarios.service'
import { roleMeta, useToast, type SelectOption } from '@/ui'
import type { UserRole } from '@/models/usuario.model'
import { useCarreras } from './useCarreras'
import { errorCodigo } from './usuarios.utils'

interface Deps {
  loadUsers: (forzar?: boolean) => Promise<unknown>
}

/** Alta de un usuario (pre-registro) y apertura de la importación masiva. */
export function useUsuarioAlta({ loadUsers }: Deps) {
  const toast = useToast()

  // ── Crear usuario (pre-registro) ───────────────────────────

  const importOpen = ref(false)
  const createOpen = ref(false)
  const createSaving = ref(false)
  const createName = ref('')
  const createEmail = ref('')
  const createRole = ref<string | number | null>('universitario')
  const createCode = ref('')
  const createArea = ref('')
  const createCareer = ref<string | number | null>('')
  const createMention = ref<string | number | null>('')
  const createExtraRoles = ref<UserRole[]>([])

  const { carreraOptions, mencionOptions } = useCarreras()
  const createMentionOptions = mencionOptions(createCareer)

  // La mención depende de la carrera: al cambiarla se descarta la anterior.
  watch(createCareer, () => {
    createMention.value = ''
  })
  // Un universitario no combina roles, y el rol principal no puede repetirse como adicional.
  watch(createRole, (rol) => {
    createExtraRoles.value = rol === 'universitario' ? [] : createExtraRoles.value.filter((r) => r !== rol)
  })

  const roleOptions: SelectOption[] = (Object.keys(roleMeta) as UserRole[]).map((role) => ({
    value: role,
    label: roleMeta[role].label,
  }))

  /** Roles que se pueden sumar al principal (el estudiante no combina roles). */
  const createExtraRoleOptions = computed(() =>
    (Object.keys(roleMeta) as UserRole[])
      .filter((role) => role !== 'universitario' && role !== createRole.value)
      .map((role) => ({ value: role, label: roleMeta[role].label })),
  )

  const createEmailError = computed(() => {
    const email = createEmail.value.trim()
    return email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? 'Escribe un correo válido.' : ''
  })
  const createCodeError = computed(() => errorCodigo(createCode.value))

  const canCreate = computed(
    () =>
      createName.value.trim().length >= 2 &&
      Boolean(createEmail.value.trim()) &&
      !createEmailError.value &&
      !createCodeError.value &&
      Boolean(createRole.value),
  )

  function openCreate() {
    createName.value = ''
    createEmail.value = ''
    createRole.value = 'universitario'
    createCode.value = ''
    createArea.value = ''
    createCareer.value = ''
    createMention.value = ''
    createExtraRoles.value = []
    createOpen.value = true
  }

  async function saveCreate() {
    if (!canCreate.value || createSaving.value) return
    const role = createRole.value as UserRole
    const name = createName.value.trim()
    const email = createEmail.value.trim().toLowerCase()
    const code = createCode.value.trim()
    const area = createArea.value.trim()
    const career = String(createCareer.value ?? '')
    const mention = String(createMention.value ?? '')

    createSaving.value = true
    try {
      await crearUsuario({
        name,
        email,
        role,
        ...(code && role === 'universitario' ? { studentCode: code } : {}),
        ...(area ? { area } : {}),
        ...(role === 'universitario' && career ? { career } : {}),
        ...(role === 'universitario' && career && mention ? { mention } : {}),
        ...(role !== 'universitario' && createExtraRoles.value.length ? { extraRoles: createExtraRoles.value } : {}),
      })
    } catch (error) {
      toast.error('No se pudo crear el usuario', { description: apiErrorMessage(error), icon: 'x-circle' })
      return
    } finally {
      createSaving.value = false
    }
    await loadUsers(true)

    createOpen.value = false
    toast.success('Usuario creado', {
      description: `${name} entrará con ${email} y tendrá el rol de ${roleMeta[role].label.toLowerCase()}.`,
      icon: 'user-plus',
    })
  }

  return {
    importOpen,
    createOpen,
    createSaving,
    createName,
    createEmail,
    createRole,
    createCode,
    createArea,
    createCareer,
    createMention,
    createExtraRoles,
    carreraOptions,
    createMentionOptions,
    createExtraRoleOptions,
    roleOptions,
    createEmailError,
    createCodeError,
    canCreate,
    openCreate,
    saveCreate,
  }
}
