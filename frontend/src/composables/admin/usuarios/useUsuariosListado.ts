import { computed, ref, watch } from 'vue'
import { useListado } from '@/composables/useListado'
import { listarTesis } from '@/services/tesis.service'
import { listarCargaDocente, listarUsuarios } from '@/services/usuarios.service'
import type { SelectOption, TabItem, IconName } from '@/ui'
import type { UserRole } from '@/models/usuario.model'
import type { TesisApiCompleta } from '@/models/tesis.model'
import type { UserRow } from '@/models/vistas.model'
import { toRow } from './usuarios.utils'

/** Lista de usuarios con su carga, filtros por rol/estado/área, selección e indicadores. */
export function useUsuariosListado() {
  /** Expedientes cargados con la lista; el perfil de cada persona los usa para mostrar su relación. */
  const thesesCache = ref<TesisApiCompleta[]>([])

  // ── Filtros y alcance ──────────────────────────────────────

  type Scope = 'todos' | UserRole

  const scopeMatchers: Record<Scope, (row: UserRow) => boolean> = {
    todos: () => true,
    universitario: (row) => row.role === 'universitario',
    docente: (row) => row.role === 'docente' || row.secondaryRoles.includes('docente'),
    jurado: (row) => row.role === 'jurado' || row.secondaryRoles.includes('jurado'),
    administrador: (row) => row.role === 'administrador' || row.secondaryRoles.includes('administrador'),
  }

  const scope = ref<Scope>('todos')
  const status = ref<string | number | null>('')
  const area = ref<string | number | null>('')

  const listado = useListado<UserRow>({
    cargar: async () => {
      const [users, theses, carga] = await Promise.all([
        listarUsuarios(),
        listarTesis(),
        // La capacidad es configuración del servidor; si falla, se usa el valor por defecto.
        listarCargaDocente().catch(() => null),
      ])
      thesesCache.value = theses
      return users.map((u) => toRow(u, theses, carga?.capacidad))
    },
    coincide: (row, termino) =>
      [row.name, row.email, row.code].some((field) => field && field.toLowerCase().includes(termino)),
    filtrar: () => (row) =>
      scopeMatchers[scope.value](row) &&
      (!status.value || row.status === status.value) &&
      (!area.value || row.area === area.value),
    porPagina: 8,
    mensajeError: 'No se pudo cargar la lista de usuarios.',
  })

  const {
    items: rows,
    cargando: loading,
    error: loadError,
    busqueda: search,
    pagina: page,
    porPagina: perPage,
    filtrados: filtered,
    paginados: paged,
    cargar: loadUsers,
  } = listado

  const tabs = computed<TabItem[]>(() =>
    (
      [
        ['todos', 'Todos', 'users'],
        ['universitario', 'Universitarios', 'graduation-cap'],
        ['docente', 'Docentes', 'user-check'],
        ['jurado', 'Jurado', 'scale'],
        ['administrador', 'Administración', 'shield-check'],
      ] as const
    ).map(([value, label, icon]) => ({
      value,
      label,
      icon,
      count: rows.value.filter(scopeMatchers[value]).length,
    })),
  )

  const statusOptions: SelectOption[] = [
    { value: '', label: 'Todos los estados' },
    { value: 'activo', label: 'Activo' },
    { value: 'pendiente', label: 'Invitación pendiente' },
    { value: 'inactivo', label: 'Inactivo' },
  ]

  const areaOptions = computed<SelectOption[]>(() => [
    { value: '', label: 'Todas las áreas' },
    ...[...new Set(rows.value.map((row) => row.area))].sort().map((value) => ({ value, label: value })),
  ])

  const hasFilters = computed(() => Boolean(search.value || status.value || area.value))

  function clearFilters() {
    search.value = ''
    status.value = ''
    area.value = ''
  }

  const selected = ref<(string | number)[]>([])

  watch([scope, status, area], () => {
    page.value = 1
    selected.value = []
  })

  watch(search, () => {
    selected.value = []
  })

  // ── Indicadores ────────────────────────────────────────────

  const stats = computed(() => {
    const total = rows.value.length
    const active = rows.value.filter((row) => row.status === 'activo').length
    const pending = rows.value.filter((row) => row.status === 'pendiente').length
    const staff = rows.value.filter((row) => row.role !== 'universitario')
    const withoutQuota = staff.filter((row) => row.capacity !== null && row.load >= row.capacity).length
    const tope = staff.find((row) => row.capacity !== null)?.capacity ?? null

    return [
      { label: 'Usuarios registrados', value: total, icon: 'users' as IconName, tone: 'primary' as const },
      { label: 'Cuentas activas', value: active, icon: 'check-circle' as IconName, tone: 'success' as const },
      {
        label: 'Invitaciones pendientes',
        value: pending,
        icon: 'mail' as IconName,
        tone: 'warning' as const,
        hint: pending ? 'Aún no inician sesión' : undefined,
      },
      {
        label: 'Docentes sin cupo',
        value: withoutQuota,
        icon: 'user-check' as IconName,
        tone: withoutQuota ? 'danger' as const : 'neutral' as const,
        hint: tope ? `Tope de ${tope} tesis por docente` : undefined,
      },
    ]
  })

  return {
    thesesCache,
    rows,
    loading,
    loadError,
    loadUsers,
    scope,
    search,
    status,
    area,
    tabs,
    statusOptions,
    areaOptions,
    hasFilters,
    clearFilters,
    filtered,
    page,
    perPage,
    paged,
    selected,
    stats,
  }
}
