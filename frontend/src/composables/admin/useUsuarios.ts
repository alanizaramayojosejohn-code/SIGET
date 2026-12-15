import { computed } from 'vue'
import { useAuthStore } from '@/stores/auth'
import type { Crumb } from '@/ui'
import { useUsuarioAlta } from './usuarios/useUsuarioAlta'
import { useUsuarioPerfil } from './usuarios/useUsuarioPerfil'
import { useUsuariosAcciones } from './usuarios/useUsuariosAcciones'
import { useUsuariosExportar } from './usuarios/useUsuariosExportar'
import { useUsuariosListado } from './usuarios/useUsuariosListado'

import { columns, tonoCarga, metaEstado } from './usuarios/usuarios.utils'

/**
 * Pantalla «Usuarios y roles»: compone el listado, las acciones, el perfil, el alta y la
 * exportación. La vista usa solo este composable.
 */
export function useUsuarios() {
  const auth = useAuthStore()

  function esUsuarioActual(row: { id: string }) {
    return row.id === auth.user?.id
  }

  const listado = useUsuariosListado()
  const { rows, filtered, selected, cargarUsuarios, thesesCache } = listado

  const acciones = useUsuariosAcciones({ rows, selected, cargarUsuarios, esUsuarioActual })
  const perfil = useUsuarioPerfil({ rows, thesesCache, aplicarCambiosUsuario: acciones.aplicarCambiosUsuario, alternarActivo: acciones.alternarActivo, esUsuarioActual })
  const alta = useUsuarioAlta({ cargarUsuarios })
  const exportacion = useUsuariosExportar({ rows, filtered })

  const crumbs = computed<Crumb[]>(() => [
    { label: 'Panel', to: `/${auth.user?.rol ?? 'administrador'}`, icon: 'layout-dashboard' },
    { label: 'Usuarios y roles' },
  ])

  const { thesesCache: _omitido, ...publicoListado } = listado
  const { aplicarCambiosUsuario: _patch, ...publicoAcciones } = acciones

  return {
    ...publicoListado,
    ...publicoAcciones,
    ...perfil,
    ...alta,
    ...exportacion,
    columns,
    metaEstado,
    tonoCarga,
    esUsuarioActual,
    crumbs,
  }
}
