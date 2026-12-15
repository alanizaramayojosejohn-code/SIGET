import type { Ref } from 'vue'
import { useExportar } from '@/composables/useExportar'
import type { ColumnaExport } from '@/lib/exportar'
import { formatDateTime, metaRol, useToast, type DropdownItem } from '@/ui'
import type { FilaUsuario } from '@/models/vistas.model'
import { etiquetaCuenta } from './usuarios.utils'

interface Deps {
  rows: Ref<FilaUsuario[]>
  filtered: Ref<FilaUsuario[]>
}

/** Exportación del padrón: XLSX del resultado filtrado y PDF del padrón completo. */
export function useUsuariosExportar({ rows, filtered }: Deps) {
  const toast = useToast()
  const { xlsx, imprimir } = useExportar()

  // ── Exportaciones ──────────────────────────────────────────

  const menuExportar: DropdownItem[] = [
    { header: 'Descargar' },
    { label: 'Resultado filtrado (XLSX)', icon: 'bar-chart', value: 'xlsx' },
    { label: 'Padrón completo (PDF)', icon: 'file-text', value: 'pdf' },
  ]


  const columnasExportar: ColumnaExport<FilaUsuario>[] = [
    { titulo: 'Nombre', valor: (r) => r.name, ancho: 32 },
    { titulo: 'Correo', valor: (r) => r.email, ancho: 34 },
    { titulo: 'Rol', valor: (r) => metaRol[r.role].label, ancho: 15 },
    { titulo: 'Código', valor: (r) => r.code ?? '', ancho: 14 },
    { titulo: 'Área', valor: (r) => r.area, ancho: 26 },
    { titulo: 'Estado', valor: (r) => etiquetaCuenta[r.status] ?? r.status, ancho: 13 },
    { titulo: 'Último ingreso', valor: (r) => (r.lastAccess ? formatDateTime(r.lastAccess) : 'Nunca'), ancho: 20 },
  ]

  async function exportarUsuarios(list: FilaUsuario[], format: 'xlsx' | 'pdf') {
    if (!list.length) {
      toast.info('Nada que exportar', { description: 'No hay usuarios con los filtros actuales.' })
      return
    }
    if (format === 'xlsx') {
      await xlsx('usuarios', 'Usuarios', columnasExportar, list)
      return
    }
    imprimir({
      titulo: 'Padrón de usuarios',
      subtitulo: `${list.length} cuenta${list.length === 1 ? '' : 's'}`,
      columnas: ['Nombre', 'Correo', 'Rol', 'Código / Área', 'Estado'],
      filas: list.map((r) => [r.name, r.email, metaRol[r.role].label, r.code ?? r.area, etiquetaCuenta[r.status] ?? r.status]),
    })
  }

  function alExportar(item: DropdownItem) {
    if (item.value === 'xlsx') exportarUsuarios(filtered.value, 'xlsx')
    else if (item.value === 'pdf') exportarUsuarios([...rows.value].sort((a, b) => a.name.localeCompare(b.name)), 'pdf')
  }

  return { menuExportar, exportarUsuarios, alExportar }
}
