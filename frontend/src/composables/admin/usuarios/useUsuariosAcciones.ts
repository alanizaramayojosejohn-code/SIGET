import type { Ref } from 'vue'
import { mensajeErrorApi } from '@/lib/mensajeErrorApi'
import { actualizarUsuario } from '@/services/usuarios.service'
import { confirmar, useToast } from '@/ui'
import type { CambiosUsuario, FilaUsuario } from '@/models/vistas.model'
import { estadoDe } from './usuarios.utils'

interface Deps {
  rows: Ref<FilaUsuario[]>
  selected: Ref<(string | number)[]>
  cargarUsuarios: (forzar?: boolean) => Promise<unknown>
  esUsuarioActual: (row: { id: string }) => boolean
}

/** Acciones sobre usuarios: guardar cambios, activar/desactivar (con confirmación) y baja masiva. */
export function useUsuariosAcciones({ rows, selected, cargarUsuarios, esUsuarioActual }: Deps) {
  const toast = useToast()

  /**
   * Aplica un cambio y actualiza la fila. Con `silencioso` no muestra el toast de error
   * (lo usa la baja masiva, que resume los fallos al final).
   */
  async function aplicarCambiosUsuario(row: FilaUsuario, body: CambiosUsuario, silencioso = false): Promise<boolean> {
    try {
      const data = await actualizarUsuario(row.id, body)
      rows.value = rows.value.map((r) =>
        r.id === row.id
          ? {
              ...r,
              name: data.nombre ?? r.name,
              email: data.correo ?? r.email,
              // Si la respuesta no trae el rol, se conserva el vigente: sin él la vista no puede pintar la fila.
              role: data.rol ?? r.role,
              rolesSecundarios: data.rolesExtra ?? r.rolesSecundarios,
              status: estadoDe(data),
              code: data.codigoEstudiante ?? null,
              area: data.area ?? '—',
              career: data.carrera ?? null,
              mention: data.mencion ?? null,
            }
          : r,
      )
      // Cambiar de rol cambia qué cuenta como «carga» (tesis asesoradas o propia): se recalcula.
      if (body.rol) void cargarUsuarios(true)
      return true
    } catch (error) {
      if (!silencioso) toast.error('No se pudo actualizar', { description: mensajeErrorApi(error), icon: 'x-circle' })
      return false
    }
  }

  /** Activa o desactiva una cuenta; desactivar pide confirmación. Nadie se desactiva a sí mismo. */
  async function alternarActivo(row: FilaUsuario): Promise<boolean> {
    if (esUsuarioActual(row)) return false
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
    if (!(await aplicarCambiosUsuario(row, { activo: active }))) return false
    toast[active ? 'success' : 'warning'](active ? 'Cuenta activada' : 'Cuenta desactivada', {
      description: row.name,
      icon: active ? 'check-circle' : 'lock',
    })
    return true
  }

  /** Desactiva las cuentas seleccionadas de una en una y resume cuántas se lograron. */
  async function bulkDeactivate() {
    const targets = rows.value.filter(
      (r) => selected.value.includes(r.id) && !esUsuarioActual(r) && r.status !== 'inactivo',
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
      if (await aplicarCambiosUsuario(row, { activo: false }, true)) hechos++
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

  return { aplicarCambiosUsuario, alternarActivo, bulkDeactivate }
}
