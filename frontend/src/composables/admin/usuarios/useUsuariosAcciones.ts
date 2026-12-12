import { computed, ref, type Ref } from 'vue'
import { apiErrorMessage } from '@/lib/apiErrorMessage'
import { actualizarUsuario } from '@/services/usuarios.service'
import { roleMeta, useToast, type DropdownItem } from '@/ui'
import type { UserRole } from '@/models/usuario.model'
import type { UserPatch, UserRow } from '@/models/vistas.model'
import { errorCodigo, statusOf } from './usuarios.utils'

interface Deps {
  rows: Ref<UserRow[]>
  selected: Ref<(string | number)[]>
  loadUsers: (forzar?: boolean) => Promise<unknown>
  isCurrentUser: (row: { id: string }) => boolean
}

/** Acciones sobre usuarios: cambio de rol, activar/desactivar, edición de código y área, y baja masiva. */
export function useUsuariosAcciones({ rows, selected, loadUsers, isCurrentUser }: Deps) {
  const toast = useToast()

  // ── Acciones sobre una fila ────────────────────────────────

  async function patchUser(row: UserRow, body: UserPatch): Promise<boolean> {
    try {
      const data = await actualizarUsuario(row.id, body)
      rows.value = rows.value.map((r) =>
        r.id === row.id
          ? { ...r, name: data.name, role: data.role, status: statusOf(data), code: data.studentCode, area: data.area ?? '—' }
          : r,
      )
      // Cambiar de rol cambia qué cuenta como «carga» (tesis asesoradas o propia): se recalcula.
      if (body.role) void loadUsers(true)
      return true
    } catch (error) {
      toast.error('No se pudo actualizar', { description: apiErrorMessage(error), icon: 'x-circle' })
      return false
    }
  }

  function rowMenu(row: UserRow): DropdownItem[] {
    const roleItems: DropdownItem[] = (Object.keys(roleMeta) as UserRole[])
      .filter((role) => role !== row.role)
      .map((role) => ({ label: roleMeta[role].label, icon: roleMeta[role].icon, value: `role:${role}` }))

    const items: DropdownItem[] = [{ header: 'Cambiar rol a' }, ...roleItems]

    items.push({ label: 'Editar código y área', icon: 'pencil', value: 'edit' })

    // Nadie puede quitarse el acceso a sí mismo desde aquí.
    if (!isCurrentUser(row)) {
      items.push(
        { divider: true },
        row.status === 'inactivo'
          ? { label: 'Activar cuenta', icon: 'check-circle', value: 'activate' }
          : { label: 'Desactivar cuenta', icon: 'x-circle', danger: true, value: 'deactivate' },
      )
    }
    return items
  }

  async function onRowAction(row: UserRow, item: DropdownItem) {
    const value = String(item.value ?? '')

    if (value.startsWith('role:')) {
      const role = value.slice(5) as UserRole
      if (await patchUser(row, { role })) {
        toast.success('Rol actualizado', {
          description: `${row.name} ahora es ${roleMeta[role].label.toLowerCase()}.`,
          icon: 'user-check',
        })
      }
      return
    }

    if (value === 'edit') {
      openEdit(row)
      return
    }

    if (value === 'activate' || value === 'deactivate') {
      const active = value === 'activate'
      if (await patchUser(row, { active })) {
        toast[active ? 'success' : 'warning'](active ? 'Cuenta activada' : 'Cuenta desactivada', {
          description: row.name,
          icon: active ? 'check-circle' : 'lock',
        })
      }
    }
  }

  // ── Edición de código y área ───────────────────────────────

  const editOpen = ref(false)
  const editTarget = ref<UserRow | null>(null)
  const editCode = ref('')
  const editArea = ref('')
  const editSaving = ref(false)

  function openEdit(row: UserRow) {
    editTarget.value = row
    editCode.value = row.code ?? ''
    editArea.value = row.area === '—' ? '' : row.area
    editOpen.value = true
  }

  const editCodeError = computed(() => errorCodigo(editCode.value))

  /** Solo se envía lo que cambió y no está vacío (el backend no admite borrar estos datos). */
  const editPatch = computed<UserPatch>(() => {
    const row = editTarget.value
    if (!row) return {}
    const code = editCode.value.trim()
    const areaValue = editArea.value.trim()
    return {
      ...(code && code !== row.code ? { studentCode: code } : {}),
      ...(areaValue && areaValue !== row.area ? { area: areaValue } : {}),
    }
  })

  const canSaveEdit = computed(() => !editCodeError.value && Object.keys(editPatch.value).length > 0)

  async function saveEdit() {
    const row = editTarget.value
    if (!row || !canSaveEdit.value) return
    editSaving.value = true
    const ok = await patchUser(row, editPatch.value)
    editSaving.value = false
    if (ok) {
      editOpen.value = false
      toast.success('Datos actualizados', { description: row.name, icon: 'check-circle' })
    }
  }

  async function bulkDeactivate() {
    const targets = rows.value.filter((r) => selected.value.includes(r.id) && !isCurrentUser(r))
    const results = await Promise.all(targets.map((r) => patchUser(r, { active: false })))
    const done = results.filter(Boolean).length
    if (done) {
      toast.warning('Cuentas desactivadas', { description: `${done} usuario(s) actualizado(s).`, icon: 'lock' })
    }
    selected.value = []
  }

  return {
    patchUser,
    rowMenu,
    onRowAction,
    bulkDeactivate,
    editOpen,
    editTarget,
    editCode,
    editArea,
    editCodeError,
    editSaving,
    canSaveEdit,
    saveEdit,
  }
}
