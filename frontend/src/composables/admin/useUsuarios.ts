import { computed } from 'vue'
import { useAuthStore } from '@/stores/auth'
import type { Crumb } from '@/ui'
import { useUsuarioAlta } from './usuarios/useUsuarioAlta'
import { useUsuarioPerfil } from './usuarios/useUsuarioPerfil'
import { useUsuariosAcciones } from './usuarios/useUsuariosAcciones'
import { useUsuariosExportar } from './usuarios/useUsuariosExportar'
import { useUsuariosListado } from './usuarios/useUsuariosListado'

import { columns, loadTone, statusMeta } from './usuarios/usuarios.utils'

/**
 * Pantalla «Usuarios y roles»: compone el listado, las acciones, el perfil, el alta y la
 * exportación. La vista usa solo este composable.
 */
export function useUsuarios() {
  const auth = useAuthStore()

  function isCurrentUser(row: { id: string }) {
    return row.id === auth.user?.id
  }

  const listado = useUsuariosListado()
  const { rows, filtered, selected, loadUsers, thesesCache } = listado

  const acciones = useUsuariosAcciones({ rows, selected, loadUsers, isCurrentUser })
  const perfil = useUsuarioPerfil({ rows, thesesCache, patchUser: acciones.patchUser, toggleActive: acciones.toggleActive, isCurrentUser })
  const alta = useUsuarioAlta({ loadUsers })
  const exportacion = useUsuariosExportar({ rows, filtered })

  const crumbs = computed<Crumb[]>(() => [
    { label: 'Panel', to: `/${auth.user?.role ?? 'administrador'}`, icon: 'layout-dashboard' },
    { label: 'Usuarios y roles' },
  ])

  const { thesesCache: _omitido, ...publicoListado } = listado
  const { patchUser: _patch, ...publicoAcciones } = acciones

  return {
    ...publicoListado,
    ...publicoAcciones,
    ...perfil,
    ...alta,
    ...exportacion,
    columns,
    statusMeta,
    loadTone,
    isCurrentUser,
    crumbs,
  }
}
