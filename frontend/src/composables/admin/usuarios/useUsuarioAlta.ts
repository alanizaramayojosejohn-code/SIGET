import { computed, ref } from 'vue'
import { apiErrorMessage } from '@/lib/apiErrorMessage'
import { crearUsuario } from '@/services/usuarios.service'
import { roleMeta, useToast, type SelectOption } from '@/ui'
import type { UserRole } from '@/models/usuario.model'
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

  const roleOptions: SelectOption[] = (Object.keys(roleMeta) as UserRole[]).map((role) => ({
    value: role,
    label: roleMeta[role].label,
  }))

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
    createOpen.value = true
  }

  async function saveCreate() {
    if (!canCreate.value || createSaving.value) return
    const role = createRole.value as UserRole
    const name = createName.value.trim()
    const email = createEmail.value.trim().toLowerCase()
    const code = createCode.value.trim()
    const area = createArea.value.trim()

    createSaving.value = true
    try {
      await crearUsuario({
        name,
        email,
        role,
        ...(code && role === 'universitario' ? { studentCode: code } : {}),
        ...(area ? { area } : {}),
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
    roleOptions,
    createEmailError,
    createCodeError,
    canCreate,
    openCreate,
    saveCreate,
  }
}
