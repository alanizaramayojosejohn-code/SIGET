import type { Ref } from 'vue'
import { useExportar } from '@/composables/useExportar'
import type { ColumnaExport } from '@/lib/exportar'
import { formatDateTime, roleMeta, useToast, type DropdownItem } from '@/ui'
import type { UserRow } from '@/models/vistas.model'
import { accountLabel } from './usuarios.utils'

interface Deps {
  rows: Ref<UserRow[]>
  filtered: Ref<UserRow[]>
}

/** Exportación del padrón: XLSX del resultado filtrado y PDF del padrón completo. */
export function useUsuariosExportar({ rows, filtered }: Deps) {
  const toast = useToast()
  const { xlsx, imprimir } = useExportar()

  // ── Exportaciones ──────────────────────────────────────────

  const exportMenu: DropdownItem[] = [
    { header: 'Descargar' },
    { label: 'Resultado filtrado (XLSX)', icon: 'bar-chart', value: 'xlsx' },
    { label: 'Padrón completo (PDF)', icon: 'file-text', value: 'pdf' },
  ]


  const exportColumns: ColumnaExport<UserRow>[] = [
    { titulo: 'Nombre', valor: (r) => r.name, ancho: 32 },
    { titulo: 'Correo', valor: (r) => r.email, ancho: 34 },
    { titulo: 'Rol', valor: (r) => roleMeta[r.role].label, ancho: 15 },
    { titulo: 'Código', valor: (r) => r.code ?? '', ancho: 14 },
    { titulo: 'Área', valor: (r) => r.area, ancho: 26 },
    { titulo: 'Estado', valor: (r) => accountLabel[r.status] ?? r.status, ancho: 13 },
    { titulo: 'Último ingreso', valor: (r) => (r.lastAccess ? formatDateTime(r.lastAccess) : 'Nunca'), ancho: 20 },
  ]

  async function exportUsers(list: UserRow[], format: 'xlsx' | 'pdf') {
    if (!list.length) {
      toast.info('Nada que exportar', { description: 'No hay usuarios con los filtros actuales.' })
      return
    }
    if (format === 'xlsx') {
      await xlsx('usuarios', 'Usuarios', exportColumns, list)
      return
    }
    imprimir({
      titulo: 'Padrón de usuarios',
      subtitulo: `${list.length} cuenta${list.length === 1 ? '' : 's'}`,
      columnas: ['Nombre', 'Correo', 'Rol', 'Código / Área', 'Estado'],
      filas: list.map((r) => [r.name, r.email, roleMeta[r.role].label, r.code ?? r.area, accountLabel[r.status] ?? r.status]),
    })
  }

  function onExport(item: DropdownItem) {
    if (item.value === 'xlsx') exportUsers(filtered.value, 'xlsx')
    else if (item.value === 'pdf') exportUsers([...rows.value].sort((a, b) => a.name.localeCompare(b.name)), 'pdf')
  }

  return { exportMenu, exportUsers, onExport }
}
