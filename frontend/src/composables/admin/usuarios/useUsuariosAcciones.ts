import type { Ref } from 'vue'
import { apiErrorMessage } from '@/lib/apiErrorMessage'
import { actualizarUsuario } from '@/services/usuarios.service'
import { confirmar, useToast } from '@/ui'
import type { UserPatch, UserRow } from '@/models/vistas.model'
import { statusOf } from './usuarios.utils'

interface Deps {
  rows: Ref<UserRow[]>
  selected: Ref<(string | number)[]>
  loadUsers: (forzar?: boolean) => Promise<unknown>
  isCurrentUser: (row: { id: string }) => boolean
}

/** Acciones sobre usuarios: guardar cambios, activar/desactivar (con confirmación) y baja masiva. */
export function useUsuariosAcciones({ rows, selected, loadUsers, isCurrentUser }: Deps) {
  const toast = useToast()

  /**
   * Aplica un cambio y actualiza la fila. Con `silencioso` no muestra el toast de error
   * (lo usa la baja masiva, que resume los fallos al final).
   */
  async function patchUser(row: UserRow, body: UserPatch, silencioso = false): Promise<boolean> {
    try {
      const data = await actualizarUsuario(row.id, body)
      rows.value = rows.value.map((r) =>
        r.id === row.id
          ? {
              ...r,
              name: data.name ?? r.name,
              email: data.email ?? r.email,
              // Si la respuesta no trae el rol, se conserva el vigente: sin él la vista no puede pintar la fila.
              role: data.role ?? r.role,
              secondaryRoles: data.extraRoles ?? r.secondaryRoles,
              status: statusOf(data),
              code: data.studentCode ?? null,
              area: data.area ?? '—',
              career: data.career ?? null,
              mention: data.mention ?? null,
            }
          : r,
      )
      // Cambiar de rol cambia qué cuenta como «carga» (tesis asesoradas o propia): se recalcula.
      if (body.role) void loadUsers(true)
      return true
    } catch (error) {
      if (!silencioso) toast.error('No se pudo actualizar', { description: apiErrorMessage(error), icon: 'x-circle' })
      return false
    }
  }

  /** Activa o desactiva una cuenta; desactivar pide confirmación. Nadie se desactiva a sí mismo. */
  async function toggleActive(row: UserRow): Promise<boolean> {
    if (isCurrentUser(row)) return false
    const active = row.status === 'inactivo'
    if (!active) {
      const ok = await confirmar({
        title: '¿Desactivar la cuenta?',
        description: `${row.name} no podrá iniciar sesión hasta que la reactives. Sus expedientes se conservan.`,
        confirmLabel: 'Desactivar cuenta',
        icon: 'lock',
      })
      if (!ok) return false
    }
    if (!(await patchUser(row, { active }))) return false
    toast[active ? 'success' : 'warning'](active ? 'Cuenta activada' : 'Cuenta desactivada', {
      description: row.name,
      icon: active ? 'check-circle' : 'lock',
    })
    return true
  }

  /** Desactiva las cuentas seleccionadas de una en una y resume cuántas se lograron. */
  async function bulkDeactivate() {
    const targets = rows.value.filter(
      (r) => selected.value.includes(r.id) && !isCurrentUser(r) && r.status !== 'inactivo',
    )
    if (!targets.length) {
      toast.info('Nada que desactivar', { description: 'Las cuentas seleccionadas ya están inactivas o es la tuya.' })
      return
    }
    const ok = await confirmar({
      title: `¿Desactivar ${targets.length} cuenta${targets.length === 1 ? '' : 's'}?`,
      description: 'No podrán iniciar sesión hasta que las reactives. Tu propia cuenta no se incluye.',
      confirmLabel: 'Desactivar cuentas',
      icon: 'lock',
    })
    if (!ok) return

    let hechos = 0
    const fallidos: string[] = []
    for (const row of targets) {
      if (await patchUser(row, { active: false }, true)) hechos++
      else fallidos.push(row.name)
    }
    if (hechos) {
      toast.warning('Cuentas desactivadas', { description: `${hechos} de ${targets.length} actualizadas.`, icon: 'lock' })
    }
    if (fallidos.length) {
      toast.error('No se pudieron desactivar algunas cuentas', {
        description: fallidos.slice(0, 3).join(', ') + (fallidos.length > 3 ? ` y ${fallidos.length - 3} más` : ''),
        icon: 'x-circle',
      })
    }
    selected.value = []
  }

  return { patchUser, toggleActive, bulkDeactivate }
}
