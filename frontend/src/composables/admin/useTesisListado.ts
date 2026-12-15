import type { AsesorCargaApi, TesisApiCompleta } from '@/models/tesis.model'
import { asesorDe, avanceDe, modalidadLabel } from '@/models/tesis.mapper'
import { computed, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import type { ColumnaExport } from '@/lib/exportar'
import { apiErrorMessage } from '@/lib/apiErrorMessage'
import { useListado } from '@/composables/useListado'
import { useExportar } from '@/composables/useExportar'
import { useAuthStore } from '@/stores/auth'
import { asignarTutor, listarCargaDocente } from '@/services/usuarios.service'
import { listarTesis } from '@/services/tesis.service'
import {
  formatDateTime,
  thesisStatusMeta,
  useToast,
  type Crumb,
  type DropdownItem,
  type SelectOption,
  type TabItem,
  type TableColumn,
  type TableSort,
  type EstadoTesis,
} from '@/ui'
import type { TesisRow } from '@/models/vistas.model'

type Scope = 'todas' | 'activas' | 'observadas' | 'por_sustentar' | 'cerradas'

const scopeMatchers: Record<Scope, (row: TesisRow) => boolean> = {
  todas: () => true,
  activas: (row) => !['aprobada', 'desaprobada', 'archivada'].includes(row.status),
  observadas: (row) => row.openObservations > 0,
  por_sustentar: (row) => ['jurado', 'sustentacion'].includes(row.status),
  cerradas: (row) => ['aprobada', 'desaprobada', 'archivada'].includes(row.status),
}

function toRow(t: TesisApiCompleta): TesisRow {
  return {
    id: t.id,
    code: t.codigo,
    title: t.titulo,
    line: t.linea,
    modality: modalidadLabel[t.modalidad] as TesisRow['modality'],
    status: t.estado,
    student: t.estudiante.nombre,
    studentCode: t.estudiante.codigoEstudiante ?? '—',
    advisor: asesorDe(t)?.nombre ?? null,
    progress: avanceDe(t.estado),
    // La API no resume las observaciones por tesis: se infiere del estado del expediente
    // (tema observado) y del de cada documento (observado por el tribunal).
    openObservations:
      (t.estado === 'observada' ? 1 : 0) + t.documentos.filter((d) => d.estado === 'observado_jurado').length,
    updatedAt: t.actualizadoEn,
  }
}

/**
 * Listado de expedientes de tesis: carga, filtros por estado/línea/asesor, orden, paginación,
 * asignación masiva de asesor y exportaciones.
 */
export function useTesisListado() {
  const toast = useToast()
  const auth = useAuthStore()
  const router = useRouter()
  const { xlsx, imprimir } = useExportar()

  // ── Registro de propuesta (solo coordinación) ──────────────

  // ── Filtros ────────────────────────────────────────────────

  const scope = ref<Scope>('activas')
  const status = ref<string | number | null>('')
  const line = ref<string | number | null>('')
  const advisor = ref<string | number | null>('')

  const sort = ref<TableSort | null>({ key: 'updatedAt', dir: 'desc' })

  const sorters: Record<string, (row: TesisRow) => string | number> = {
    code: (row) => row.code,
    student: (row) => row.student,
    progress: (row) => row.progress,
    updatedAt: (row) => new Date(row.updatedAt).getTime(),
  }

  // ── Expedientes ────────────────────────────────────────────

  const listado = useListado<TesisRow>({
    cargar: async () => (await listarTesis()).map(toRow),
    coincide: (row, termino) =>
      [row.code, row.title, row.student, row.studentCode].some((field) => field.toLowerCase().includes(termino)),
    filtrar: () => (row) => {
      if (!scopeMatchers[scope.value](row)) return false
      if (status.value && row.status !== status.value) return false
      if (line.value && row.line !== line.value) return false
      if (advisor.value === '__sin__' && row.advisor) return false
      if (advisor.value && advisor.value !== '__sin__' && row.advisor !== advisor.value) return false
      return true
    },
    ordenar: () => {
      const current = sort.value
      const read = current && sorters[current.key]
      if (!current || !read) return null
      const dir = current.dir === 'asc' ? 1 : -1
      return (a, b) => {
        const left = read(a)
        const right = read(b)
        if (left === right) return 0
        return left > right ? dir : -dir
      }
    },
    porPagina: 8,
    mensajeError: 'No se pudo cargar la lista de tesis.',
  })

  const {
    items: rows,
    cargando: loading,
    error: loadError,
    busqueda: search,
    pagina: page,
    porPagina: perPage,
    filtrados: filtered,
    ordenados: sorted,
    paginados: paged,
    cargar: loadTheses,
  } = listado

  const tabs = computed<TabItem[]>(() =>
    (
      [
        ['todas', 'Todas', 'book-open'],
        ['activas', 'En trámite', 'workflow'],
        ['observadas', 'Con observaciones', 'message-square'],
        ['por_sustentar', 'Por defender', 'scale'],
        ['cerradas', 'Cerradas', 'archive'],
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
    ...(Object.keys(thesisStatusMeta) as EstadoTesis[]).map((key) => ({
      value: key,
      label: thesisStatusMeta[key].etiqueta,
    })),
  ]

  const lineOptions = computed<SelectOption[]>(() => [
    { value: '', label: 'Todas las líneas' },
    ...[...new Set(rows.value.map((row) => row.line))].sort().map((value) => ({ value, label: value })),
  ])

  const advisorOptions = computed<SelectOption[]>(() => [
    { value: '', label: 'Todos los asesores' },
    ...[...new Set(rows.value.map((row) => row.advisor).filter((name): name is string => Boolean(name)))]
      .sort()
      .map((value) => ({ value, label: value })),
    { value: '__sin__', label: 'Sin asesor asignado' },
  ])

  const hasFilters = computed(
    () => Boolean(search.value || status.value || line.value || advisor.value),
  )

  function clearFilters() {
    search.value = ''
    status.value = ''
    line.value = ''
    advisor.value = ''
  }

  const selected = ref<(string | number)[]>([])

  watch([scope, status, line, advisor], () => {
    page.value = 1
    selected.value = []
  })

  watch(search, () => {
    selected.value = []
  })

  // ── Tabla ──────────────────────────────────────────────────

  const columns: TableColumn[] = [
    { key: 'code', label: 'Expediente', width: '10rem', sortable: true },
    { key: 'title', label: 'Tema' },
    { key: 'student', label: 'Estudiante y asesor', width: '15rem', sortable: true, hideOnMobile: true },
    { key: 'progress', label: 'Avance', width: '7.5rem', sortable: true, hideOnMobile: true },
    { key: 'updatedAt', label: 'Movimiento', width: '8.5rem', align: 'right', sortable: true },
    { key: 'actions', label: '', width: '6.5rem', align: 'right' },
  ]

  /** Fila a la que se le cambia el asesor (modal `CambiarAsesorModal`). */
  const changeAdvisorRow = ref<TesisRow | null>(null)
  const changeAdvisorOpen = ref(false)

  const rowMenu = computed<DropdownItem[]>(() => [
    { header: 'Expediente' },
    { label: 'Abrir expediente', icon: 'external-link', value: 'open' },
    ...(auth.user?.role === 'administrador'
      ? [
          { label: 'Cambiar asesor', icon: 'repeat' as const, value: 'advisor' },
          { label: 'Designar tribunal', icon: 'scale' as const, value: 'jury' },
          { label: 'Programar defensa', icon: 'calendar-check' as const, value: 'defense' },
        ]
      : []),
  ])

  // ── Navegación ─────────────────────────────────────────────

  function openThesis(row: { id: string }) {
    router.push({ name: 'tesis-detalle', params: { id: row.id } })
  }

  function onRowMenu(row: TesisRow, item: DropdownItem) {
    if (item.value === 'open') openThesis(row)
    else if (item.value === 'advisor') {
      changeAdvisorRow.value = row
      changeAdvisorOpen.value = true
    } else if (item.value === 'jury') router.push('/designaciones')
    else if (item.value === 'defense') router.push({ path: '/gestion/sustentaciones', query: { tesis: row.id } })
  }

  const crumbs = computed<Crumb[]>(() => [
    { label: 'Panel', to: `/${auth.user?.role ?? 'administrador'}`, icon: 'layout-dashboard' },
    { label: 'Proyectos de grado' },
  ])

  // ── Exportaciones ──────────────────────────────────────────

  const exportMenu: DropdownItem[] = [
    { header: 'Descargar' },
    { label: 'Resultado filtrado (XLSX)', icon: 'bar-chart', value: 'xlsx' },
    { label: 'Listado oficial del periodo (PDF)', icon: 'file-text', value: 'pdf' },
  ]

  const exportColumns: ColumnaExport<TesisRow>[] = [
    { titulo: 'Expediente', valor: (r) => r.code, ancho: 16 },
    { titulo: 'Título', valor: (r) => r.title, ancho: 60 },
    { titulo: 'Estudiante', valor: (r) => r.student, ancho: 30 },
    { titulo: 'Código', valor: (r) => r.studentCode, ancho: 14 },
    { titulo: 'Asesor', valor: (r) => r.advisor ?? 'Sin asesor', ancho: 30 },
    { titulo: 'Línea', valor: (r) => r.line, ancho: 24 },
    { titulo: 'Modalidad', valor: (r) => r.modality, ancho: 22 },
    { titulo: 'Estado', valor: (r) => thesisStatusMeta[r.status].etiqueta, ancho: 16 },
    { titulo: 'Avance (%)', valor: (r) => r.progress, ancho: 11 },
    { titulo: 'Último movimiento', valor: (r) => formatDateTime(r.updatedAt), ancho: 20 },
  ]

  async function exportRows(list: TesisRow[], format: 'xlsx' | 'pdf') {
    if (!list.length) {
      toast.info('Nada que exportar', { description: 'No hay expedientes con los filtros actuales.' })
      return
    }
    if (format === 'xlsx') {
      await xlsx('tesis', 'Tesis', exportColumns, list)
      return
    }
    imprimir({
      titulo: 'Listado de expedientes de tesis',
      subtitulo: `${list.length} expediente${list.length === 1 ? '' : 's'}`,
      columnas: ['Expediente', 'Título', 'Estudiante', 'Asesor', 'Estado'],
      filas: list.map((r) => [r.code, r.title, r.student, r.advisor ?? 'Sin asesor', thesisStatusMeta[r.status].etiqueta]),
    })
  }

  function onExport(item: DropdownItem) {
    if (item.value === 'xlsx') exportRows(filtered.value, 'xlsx')
    else if (item.value === 'pdf') exportRows([...rows.value].sort((a, b) => a.code.localeCompare(b.code)), 'pdf')
  }

  function progressTone(row: TesisRow) {
    if (row.status === 'desaprobada') return 'danger' as const
    if (row.status === 'aprobada') return 'success' as const
    if (row.status === 'observada') return 'warning' as const
    return 'accent' as const
  }

  // ── Asignar asesor en masa ─────────────────────────────────

  const advisorModalOpen = ref(false)
  const advisorChoice = ref<string | number | null>(null)
  const advisorList = ref<AsesorCargaApi[]>([])
  const advisorSaving = ref(false)

  const canAssignAdvisor = computed(() => auth.user?.role === 'administrador')

  /** Solo las tesis seleccionadas que aún no tienen asesor; las demás se omiten. */
  const selectedWithoutAdvisor = computed(() =>
    rows.value.filter((row) => selected.value.includes(row.id) && !row.advisor),
  )

  const advisorChoiceOptions = computed<SelectOption[]>(() =>
    advisorList.value.map((a) => ({
      value: a.id,
      label: `${a.nombre} · ${a.carga}/${a.capacidad}${a.lleno ? ' (sin cupo)' : ''}`,
      disabled: a.lleno,
    })),
  )

  const chosenAdvisor = computed(() => advisorList.value.find((a) => a.id === advisorChoice.value))
  const remainingQuota = computed(() => (chosenAdvisor.value ? chosenAdvisor.value.capacidad - chosenAdvisor.value.carga : 0))

  async function openAdvisorModal() {
    advisorChoice.value = null
    advisorModalOpen.value = true
    try {
      advisorList.value = (await listarCargaDocente()).datos
    } catch (error) {
      toast.error('No se pudo cargar a los docentes', { description: apiErrorMessage(error), icon: 'x-circle' })
    }
  }

  async function assignAdvisor() {
    const advisor = chosenAdvisor.value
    if (!advisor || advisorSaving.value) return
    advisorSaving.value = true

    const failures: string[] = []
    let done = 0
    // Una por una: el backend comprueba el cupo en cada asignación.
    for (const row of selectedWithoutAdvisor.value) {
      try {
        await asignarTutor(row.id, advisor.id)
        done += 1
      } catch (error) {
        failures.push(`${row.code}: ${apiErrorMessage(error)}`)
      }
    }
    advisorSaving.value = false
    advisorModalOpen.value = false
    selected.value = []
    await loadTheses()

    if (done) {
      toast.success('Asesor asignado', {
        description: `${advisor.nombre} asesora ahora ${done} tesis más.`,
        icon: 'user-check',
      })
    }
    if (failures.length) {
      toast.error(`No se pudo asignar en ${failures.length} tesis`, { description: failures.slice(0, 3).join(' · '), icon: 'x-circle' })
    }
  }

  return {
    changeAdvisorRow,
    changeAdvisorOpen,
    loadTheses,
    rows,
    loading,
    loadError,
    scope,
    search,
    status,
    line,
    advisor,
    tabs,
    statusOptions,
    lineOptions,
    advisorOptions,
    hasFilters,
    clearFilters,
    filtered,
    sorted,
    page,
    perPage,
    paged,
    selected,
    sort,
    columns,
    rowMenu,
    openThesis,
    onRowMenu,
    crumbs,
    exportMenu,
    exportRows,
    onExport,
    progressTone,
    advisorModalOpen,
    advisorChoice,
    advisorChoiceOptions,
    advisorSaving,
    selectedWithoutAdvisor,
    canAssignAdvisor,
    openAdvisorModal,
    assignAdvisor,
    chosenAdvisor,
    remainingQuota,
  }
}
