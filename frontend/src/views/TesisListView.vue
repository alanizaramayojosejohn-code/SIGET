<script setup lang="ts">
import { useRouter } from 'vue-router'
import { exportarXlsx, imprimirDocumento, type ColumnaExport } from '@/lib/exportar'
import RegistrarPropuestaModal from '@/components/RegistrarPropuestaModal.vue'
import { computed, onMounted, ref, watch } from 'vue'
import { useAuthStore } from '@/stores/auth'
import { api, apiErrorMessage, listarTodo } from '@/lib/api'
import { backendEnabled } from '@/lib/config'
import { asesorDe, avanceDe, modalidadLabel, type AsesorCargaApi, type TesisApiCompleta } from '@/lib/tesis-api'
import {
  UiAlert,
  UiAvatar,
  UiBadge,
  UiButton,
  UiCard,
  UiDropdown,
  UiEmptyState,
  UiIcon,
  UiIconButton,
  UiInput,
  UiModal,
  UiPageHeader,
  UiPagination,
  UiProgress,
  UiSelect,
  UiStatusBadge,
  UiTable,
  UiTabs,
  UiTooltip,
  formatDateTime,
  formatRelative,
  thesisStatusMeta,
  useToast,
  type Crumb,
  type DropdownItem,
  type SelectOption,
  type TabItem,
  type TableColumn,
  type TableSort,
  type ThesisStatus,
} from '@/ui'

const toast = useToast()
const auth = useAuthStore()
const router = useRouter()

// ── Registro de propuesta (solo coordinación) ──────────────
const proposalOpen = ref(false)
const canRegister = computed(() => !backendEnabled || auth.user?.role === 'administrador')
const period = '2026-II'

/** ISO desplazado en días respecto a ahora. */
function inDays(days: number, hour = 12, minute = 0): string {
  const date = new Date()
  date.setDate(date.getDate() + days)
  date.setHours(hour, minute, 0, 0)
  return date.toISOString()
}

// ── Expedientes ────────────────────────────────────────────

interface Row {
  id: string
  code: string
  title: string
  line: string
  modality: 'Tesis' | 'Trabajo de investigación' | 'Suficiencia profesional'
  status: ThesisStatus
  student: string
  studentCode: string
  advisor: string | null
  progress: number
  openObservations: number
  updatedAt: string
}

const seedRows: Row[] = [
  {
    id: 'th-0188',
    code: 'EXP-2026-0188',
    title: 'Arquitectura de microservicios para la interoperabilidad de los sistemas académicos',
    line: 'Ingeniería de software',
    modality: 'Tesis',
    status: 'sustentacion',
    student: 'Mariana Huanca Ccama',
    studentCode: '2019-45120',
    advisor: 'Dr. Edwin Quispe Mamani',
    progress: 100,
    openObservations: 0,
    updatedAt: inDays(-2, 16, 20),
  },
  {
    id: 'th-0191',
    code: 'EXP-2026-0191',
    title: 'Modelo predictivo de deserción universitaria mediante aprendizaje supervisado',
    line: 'Ciencia de datos',
    modality: 'Tesis',
    status: 'en_revision',
    student: 'Diego Mamani Peralta',
    studentCode: '2019-45088',
    advisor: 'Mg. Carla Meneses Villar',
    progress: 88,
    openObservations: 2,
    updatedAt: inDays(-1, 11, 5),
  },
  {
    id: 'th-0194',
    code: 'EXP-2026-0194',
    title: 'Detección de intrusiones basada en análisis de tráfico cifrado en redes institucionales',
    line: 'Ciberseguridad',
    modality: 'Tesis',
    status: 'observada',
    student: 'Rocío Condori Ayala',
    studentCode: '2020-46011',
    advisor: 'Mg. Lucía Paredes Rojas',
    progress: 46,
    openObservations: 4,
    updatedAt: inDays(-6, 9, 40),
  },
  {
    id: 'th-0197',
    code: 'EXP-2026-0197',
    title: 'Plataforma IoT de monitoreo de calidad del agua con sensores de bajo costo',
    line: 'Redes e infraestructura',
    modality: 'Tesis',
    status: 'en_desarrollo',
    student: 'Álvaro Pineda Luque',
    studentCode: '2019-45203',
    advisor: 'Dr. Raúl Ticona Flores',
    progress: 62,
    openObservations: 1,
    updatedAt: inDays(-3, 14, 15),
  },
  {
    id: 'th-0201',
    code: 'EXP-2026-0201',
    title: 'Asistente conversacional con recuperación aumentada para trámites académicos',
    line: 'Sistemas inteligentes',
    modality: 'Tesis',
    status: 'propuesta',
    student: 'Brian Zapata Cutipa',
    studentCode: '2018-44072',
    advisor: 'Dr. Hernán Cáceres Loayza',
    progress: 8,
    openObservations: 0,
    updatedAt: inDays(-11, 8, 45),
  },
  {
    id: 'th-0202',
    code: 'EXP-2026-0202',
    title: 'Gobierno de datos bajo COBIT 2019 para la Oficina de Tecnologías de Información',
    line: 'Gestión de TI',
    modality: 'Trabajo de investigación',
    status: 'propuesta',
    student: 'Nayeli Vargas Chambi',
    studentCode: '2020-46255',
    advisor: 'Mg. Sofía Ninaja Apaza',
    progress: 5,
    openObservations: 0,
    updatedAt: inDays(-8, 16, 10),
  },
  {
    id: 'th-0203',
    code: 'EXP-2026-0203',
    title: 'Visión por computadora para el conteo automático de aforo en bibliotecas',
    line: 'Sistemas inteligentes',
    modality: 'Tesis',
    status: 'propuesta',
    student: 'Óscar Benavides Calla',
    studentCode: '2019-45311',
    advisor: null,
    progress: 3,
    openObservations: 0,
    updatedAt: inDays(-4, 10, 20),
  },
  {
    id: 'th-0185',
    code: 'EXP-2026-0185',
    title: 'Pipeline de integración continua con contenedores para laboratorios de desarrollo',
    line: 'Ingeniería de software',
    modality: 'Tesis',
    status: 'tema_aprobado',
    student: 'Fiorella Núñez Tapia',
    studentCode: '2020-46307',
    advisor: 'Dr. Edwin Quispe Mamani',
    progress: 22,
    openObservations: 0,
    updatedAt: inDays(-14, 12),
  },
  {
    id: 'th-0176',
    code: 'EXP-2026-0176',
    title: 'Tablero analítico para el seguimiento de indicadores de titulación',
    line: 'Ciencia de datos',
    modality: 'Tesis',
    status: 'jurado',
    student: 'Jhonatan Arapa Yupanqui',
    studentCode: '2018-44190',
    advisor: 'Mg. Carla Meneses Villar',
    progress: 95,
    openObservations: 1,
    updatedAt: inDays(-5, 18, 30),
  },
  {
    id: 'th-0180',
    code: 'EXP-2026-0180',
    title: 'Aplicación móvil para la gestión de prácticas preprofesionales con firma digital',
    line: 'Ingeniería de software',
    modality: 'Tesis',
    status: 'en_desarrollo',
    student: 'Ariana Flores Quenaya',
    studentCode: '2020-46520',
    advisor: 'Mg. Sofía Ninaja Apaza',
    progress: 54,
    openObservations: 2,
    updatedAt: inDays(-7, 10),
  },
  {
    id: 'th-0182',
    code: 'EXP-2026-0182',
    title: 'Marco de evaluación de madurez en ciberseguridad para entidades públicas',
    line: 'Ciberseguridad',
    modality: 'Trabajo de investigación',
    status: 'en_desarrollo',
    student: 'Luis Ccallo Mamani',
    studentCode: '2019-45533',
    advisor: 'Mg. Lucía Paredes Rojas',
    progress: 71,
    openObservations: 0,
    updatedAt: inDays(-4, 16, 50),
  },
  {
    id: 'th-0179',
    code: 'EXP-2026-0179',
    title: 'Automatización del proceso de constancias académicas mediante RPA y firma electrónica',
    line: 'Gestión de TI',
    modality: 'Suficiencia profesional',
    status: 'en_revision',
    student: 'Camila Abarca Ruelas',
    studentCode: '2018-44288',
    advisor: 'Mg. Sofía Ninaja Apaza',
    progress: 90,
    openObservations: 3,
    updatedAt: inDays(0, 9, 10),
  },
  {
    id: 'th-0190',
    code: 'EXP-2026-0190',
    title: 'Clasificación de incidencias de mesa de ayuda con procesamiento de lenguaje natural',
    line: 'Sistemas inteligentes',
    modality: 'Tesis',
    status: 'sustentacion',
    student: 'Sebastián Rojas Inquilla',
    studentCode: '2020-46618',
    advisor: 'Dr. Hernán Cáceres Loayza',
    progress: 100,
    openObservations: 0,
    updatedAt: inDays(-1, 15),
  },
  {
    id: 'th-0163',
    code: 'EXP-2026-0163',
    title: 'Migración del repositorio institucional a una arquitectura orientada a servicios',
    line: 'Ingeniería de software',
    modality: 'Tesis',
    status: 'observada',
    student: 'Paola Choquehuanca Lipe',
    studentCode: '2019-45640',
    advisor: 'Dr. Edwin Quispe Mamani',
    progress: 38,
    openObservations: 5,
    updatedAt: inDays(-9, 11, 25),
  },
  {
    id: 'th-0171',
    code: 'EXP-2026-0171',
    title: 'Segmentación de estudiantes por desempeño académico con agrupamiento difuso',
    line: 'Ciencia de datos',
    modality: 'Tesis',
    status: 'aprobada',
    student: 'Melisa Gutiérrez Pacho',
    studentCode: '2020-46412',
    advisor: 'Dr. Hernán Cáceres Loayza',
    progress: 100,
    openObservations: 0,
    updatedAt: inDays(-21, 12, 45),
  },
  {
    id: 'th-0168',
    code: 'EXP-2026-0168',
    title: 'Implementación de SD-WAN para la interconexión de las sedes descentralizadas',
    line: 'Redes e infraestructura',
    modality: 'Tesis',
    status: 'aprobada',
    student: 'Renzo Salcedo Bustinza',
    studentCode: '2019-45427',
    advisor: 'Dr. Raúl Ticona Flores',
    progress: 100,
    openObservations: 0,
    updatedAt: inDays(-35, 17),
  },
  {
    id: 'th-0155',
    code: 'EXP-2026-0155',
    title: 'Optimización del enrutamiento inalámbrico del campus con redes definidas por software',
    line: 'Redes e infraestructura',
    modality: 'Tesis',
    status: 'desaprobada',
    student: 'Gabriel Aguilar Muñoz',
    studentCode: '2018-44351',
    advisor: 'Dr. Raúl Ticona Flores',
    progress: 100,
    openObservations: 0,
    updatedAt: inDays(-48, 18),
  },
  {
    id: 'th-0142',
    code: 'EXP-2025-0142',
    title: 'Sistema de trazabilidad de activos informáticos con códigos QR y lectura móvil',
    line: 'Gestión de TI',
    modality: 'Trabajo de investigación',
    status: 'archivada',
    student: 'Katherine Soto Rivera',
    studentCode: '2020-46140',
    advisor: 'Mg. Sofía Ninaja Apaza',
    progress: 31,
    openObservations: 0,
    updatedAt: inDays(-120, 12),
  },
]

const rows = ref<Row[]>(backendEnabled ? [] : seedRows)
const loading = ref(backendEnabled)
const loadError = ref('')

function toRow(t: TesisApiCompleta): Row {
  return {
    id: t.id,
    code: t.code,
    title: t.title,
    line: t.line,
    modality: modalidadLabel[t.modality] as Row['modality'],
    status: t.status,
    student: t.student.name,
    studentCode: t.student.studentCode ?? '—',
    advisor: asesorDe(t)?.name ?? null,
    progress: avanceDe(t.status),
    // La API todavía no resume las observaciones abiertas por tesis.
    openObservations: 0,
    updatedAt: t.updatedAt,
  }
}

async function loadTheses() {
  if (!backendEnabled) return
  loading.value = true
  loadError.value = ''
  try {
    rows.value = (await listarTodo<TesisApiCompleta>('/theses')).map(toRow)
  } catch (error) {
    loadError.value = apiErrorMessage(error, 'No se pudo cargar la lista de tesis.')
  } finally {
    loading.value = false
  }
}

onMounted(loadTheses)

// ── Filtros ────────────────────────────────────────────────

type Scope = 'todas' | 'activas' | 'observadas' | 'por_sustentar' | 'cerradas'

const scopeMatchers: Record<Scope, (row: Row) => boolean> = {
  todas: () => true,
  activas: (row) =>
    !['aprobada', 'desaprobada', 'archivada'].includes(row.status),
  observadas: (row) => row.openObservations > 0,
  por_sustentar: (row) => ['jurado', 'sustentacion'].includes(row.status),
  cerradas: (row) => ['aprobada', 'desaprobada', 'archivada'].includes(row.status),
}

const scope = ref<Scope>('activas')
const search = ref('')
const status = ref<string | number | null>('')
const line = ref<string | number | null>('')
const advisor = ref<string | number | null>('')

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
  ...(Object.keys(thesisStatusMeta) as ThesisStatus[]).map((key) => ({
    value: key,
    label: thesisStatusMeta[key].label,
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

const filtered = computed(() => {
  const term = search.value.trim().toLowerCase()

  return rows.value.filter((row) => {
    if (!scopeMatchers[scope.value](row)) return false
    if (status.value && row.status !== status.value) return false
    if (line.value && row.line !== line.value) return false

    if (advisor.value === '__sin__' && row.advisor) return false
    if (advisor.value && advisor.value !== '__sin__' && row.advisor !== advisor.value) return false

    if (!term) return true
    return [row.code, row.title, row.student, row.studentCode].some((field) =>
      field.toLowerCase().includes(term),
    )
  })
})

// ── Orden y paginación ─────────────────────────────────────

const sort = ref<TableSort | null>({ key: 'updatedAt', dir: 'desc' })

const sorters: Record<string, (row: Row) => string | number> = {
  code: (row) => row.code,
  student: (row) => row.student,
  progress: (row) => row.progress,
  updatedAt: (row) => new Date(row.updatedAt).getTime(),
}

const sorted = computed(() => {
  const current = sort.value
  const read = current && sorters[current.key]
  if (!current || !read) return filtered.value

  const dir = current.dir === 'asc' ? 1 : -1
  return [...filtered.value].sort((a, b) => {
    const left = read(a)
    const right = read(b)
    if (left === right) return 0
    return left > right ? dir : -dir
  })
})

const page = ref(1)
const perPage = 8

const paged = computed(() => sorted.value.slice((page.value - 1) * perPage, page.value * perPage))

const selected = ref<(string | number)[]>([])

watch([scope, search, status, line, advisor], () => {
  page.value = 1
  selected.value = []
})

// ── Tabla ──────────────────────────────────────────────────

const columns: TableColumn[] = [
  { key: 'code', label: 'Expediente', width: '10rem', sortable: true },
  { key: 'title', label: 'Tema' },
  { key: 'student', label: 'Estudiante y asesor', width: '15rem', sortable: true, hideOnMobile: true },
  { key: 'progress', label: 'Avance', width: '7.5rem', sortable: true, hideOnMobile: true },
  { key: 'updatedAt', label: 'Movimiento', width: '8.5rem', align: 'right', sortable: true },
  { key: 'actions', label: '', width: '5rem', align: 'right' },
]

const rowMenu = computed<DropdownItem[]>(() => [
  { header: 'Expediente' },
  { label: 'Abrir expediente', icon: 'external-link', value: 'open' },
  ...(auth.user?.role === 'administrador' || !backendEnabled
    ? [
        { label: 'Designar jurado', icon: 'scale' as const, value: 'jury' },
        { label: 'Programar defensa', icon: 'calendar-check' as const, value: 'defense' },
      ]
    : []),
])

function openThesis(row: Row) {
  router.push({ name: 'tesis-detalle', params: { id: row.id } })
}

function onRowMenu(row: Row, item: DropdownItem) {
  if (item.value === 'open') openThesis(row)
  else if (item.value === 'jury') router.push('/designaciones')
  else if (item.value === 'defense') router.push({ path: '/cronograma', query: { tesis: row.id } })
}

const crumbs = computed<Crumb[]>(() => [
  { label: 'Panel', to: `/${auth.user?.role ?? 'administrador'}`, icon: 'layout-dashboard' },
  { label: 'Tesis' },
])

const exportMenu: DropdownItem[] = [
  { header: 'Descargar' },
  { label: 'Resultado filtrado (XLSX)', icon: 'bar-chart', value: 'xlsx' },
  { label: 'Listado oficial del periodo (PDF)', icon: 'file-text', value: 'pdf' },
]

const exportColumns: ColumnaExport<Row>[] = [
  { titulo: 'Expediente', valor: (r) => r.code, ancho: 16 },
  { titulo: 'Título', valor: (r) => r.title, ancho: 60 },
  { titulo: 'Estudiante', valor: (r) => r.student, ancho: 30 },
  { titulo: 'Código', valor: (r) => r.studentCode, ancho: 14 },
  { titulo: 'Asesor', valor: (r) => r.advisor ?? 'Sin asesor', ancho: 30 },
  { titulo: 'Línea', valor: (r) => r.line, ancho: 24 },
  { titulo: 'Modalidad', valor: (r) => r.modality, ancho: 22 },
  { titulo: 'Estado', valor: (r) => thesisStatusMeta[r.status].label, ancho: 16 },
  { titulo: 'Avance (%)', valor: (r) => r.progress, ancho: 11 },
  { titulo: 'Último movimiento', valor: (r) => formatDateTime(r.updatedAt), ancho: 20 },
]

async function exportRows(list: Row[], format: 'xlsx' | 'pdf') {
  if (!list.length) {
    toast.info('Nada que exportar', { description: 'No hay expedientes con los filtros actuales.' })
    return
  }
  if (format === 'xlsx') {
    try {
      await exportarXlsx('tesis', 'Tesis', exportColumns, list)
    } catch {
      toast.error('No se pudo generar el archivo')
    }
    return
  }
  const opened = imprimirDocumento({
    titulo: 'Listado de expedientes de tesis',
    subtitulo: `${list.length} expediente${list.length === 1 ? '' : 's'}`,
    columnas: ['Expediente', 'Título', 'Estudiante', 'Asesor', 'Estado'],
    filas: list.map((r) => [r.code, r.title, r.student, r.advisor ?? 'Sin asesor', thesisStatusMeta[r.status].label]),
  })
  if (!opened) toast.error('El navegador bloqueó la ventana', { description: 'Permite las ventanas emergentes para imprimir.' })
}

function onExport(item: DropdownItem) {
  if (item.value === 'xlsx') exportRows(filtered.value, 'xlsx')
  else if (item.value === 'pdf') exportRows([...rows.value].sort((a, b) => a.code.localeCompare(b.code)), 'pdf')
}

function progressTone(row: Row) {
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

const canAssignAdvisor = computed(() => backendEnabled && auth.user?.role === 'administrador')

/** Solo las tesis seleccionadas que aún no tienen asesor; las demás se omiten. */
const selectedWithoutAdvisor = computed(() =>
  rows.value.filter((row) => selected.value.includes(row.id) && !row.advisor),
)

const advisorChoiceOptions = computed<SelectOption[]>(() =>
  advisorList.value.map((a) => ({
    value: a.id,
    label: `${a.name} · ${a.load}/${a.capacity}${a.full ? ' (sin cupo)' : ''}`,
    disabled: a.full,
  })),
)

const chosenAdvisor = computed(() => advisorList.value.find((a) => a.id === advisorChoice.value))
const remainingQuota = computed(() => (chosenAdvisor.value ? chosenAdvisor.value.capacity - chosenAdvisor.value.load : 0))

async function openAdvisorModal() {
  advisorChoice.value = null
  advisorModalOpen.value = true
  try {
    advisorList.value = (await api.get<{ data: AsesorCargaApi[] }>('/advisors/load')).data.data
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
      await api.put(`/theses/${row.id}/tutors/${advisor.id}`, { role: 'asesor' })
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
      description: `${advisor.name} asesora ahora ${done} tesis más.`,
      icon: 'user-check',
    })
  }
  if (failures.length) {
    toast.error(`No se pudo asignar en ${failures.length} tesis`, { description: failures.slice(0, 3).join(' · '), icon: 'x-circle' })
  }
}

function notImplemented(what: string) {
  toast.info(what, { description: 'Se habilitará al conectar el backend.', icon: 'info' })
}
</script>

<template>
  <div class="flex flex-col gap-6">
    <UiPageHeader
      title="Tesis"
      description="Todos los expedientes de la escuela profesional, con su estado y último movimiento."
      icon="book-open"
      :breadcrumbs="crumbs"
    >
      <template #meta>
        <UiBadge tone="primary" icon="calendar">Periodo {{ period }}</UiBadge>
        <UiBadge tone="outline" icon="folder">{{ rows.length }} expedientes</UiBadge>
      </template>

      <template #actions>
        <UiDropdown align="end" :items="exportMenu" label="Exportar" @select="onExport">
          <template #trigger>
            <UiButton variant="secondary" icon="download" icon-right="chevron-down">
              Exportar
            </UiButton>
          </template>
        </UiDropdown>

        <UiButton v-if="canRegister" icon="plus" @click="proposalOpen = true">
          Nueva propuesta
        </UiButton>
      </template>
    </UiPageHeader>

    <UiAlert v-if="loadError" tone="danger" title="No se pudo cargar">
      {{ loadError }}
    </UiAlert>

    <!-- ── Filtros ──────────────────────────────────────── -->
    <UiCard padding="sm">
      <div class="flex flex-col gap-3 lg:flex-row lg:items-center">
        <div class="lg:max-w-xs lg:flex-1">
          <UiInput
            v-model="search"
            placeholder="Buscar por código, tema o estudiante…"
            icon="search"
            size="sm"
            clearable
          />
        </div>

        <div class="grid flex-1 grid-cols-1 gap-3 sm:grid-cols-3">
          <UiSelect v-model="status" :options="statusOptions" size="sm" icon="filter" />
          <UiSelect v-model="line" :options="lineOptions" size="sm" icon="tag" />
          <UiSelect v-model="advisor" :options="advisorOptions" size="sm" icon="user-check" />
        </div>

        <UiButton
          v-if="hasFilters"
          variant="ghost"
          size="sm"
          icon="x"
          class="shrink-0"
          @click="clearFilters"
        >
          Limpiar
        </UiButton>
      </div>
    </UiCard>

    <!-- ── Alcance ──────────────────────────────────────── -->
    <div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <UiTabs v-model="scope" :items="tabs" variant="pills" size="sm" />

      <p class="shrink-0 text-[12.5px] text-text-muted">
        <span class="font-semibold tabular-nums text-text">{{ filtered.length }}</span>
        expediente{{ filtered.length === 1 ? '' : 's' }} según los filtros
      </p>
    </div>

    <!-- ── Selección múltiple ───────────────────────────── -->
    <Transition name="fade">
      <div
        v-if="selected.length"
        class="flex flex-wrap items-center gap-3 rounded-xl border border-accent/25 bg-accent-soft px-4 py-2.5"
      >
        <UiIcon name="list-checks" :size="16" class="text-accent-soft-fg" />
        <p class="flex-1 text-[13px] font-medium text-accent-soft-fg">
          {{ selected.length }} expediente{{ selected.length === 1 ? '' : 's' }} seleccionado{{
            selected.length === 1 ? '' : 's'
          }}
        </p>

        <UiButton
          v-if="canAssignAdvisor"
          size="xs"
          variant="secondary"
          icon="user-check"
          :disabled="!selectedWithoutAdvisor.length"
          @click="openAdvisorModal"
        >
          Asignar asesor
        </UiButton>
        <UiButton size="xs" variant="secondary" icon="scale" @click="notImplemented('Designación de jurado')">
          Designar jurado
        </UiButton>
        <UiButton size="xs" variant="secondary" icon="download" @click="exportRows(rows.filter((r) => selected.includes(r.id)), 'xlsx')">
          Exportar
        </UiButton>
        <UiButton size="xs" variant="ghost" icon="x" @click="selected = []">
          Quitar selección
        </UiButton>
      </div>
    </Transition>

    <!-- ── Tabla ────────────────────────────────────────── -->
    <UiTable
      v-model:sort="sort"
      v-model:selected="selected"
      :columns="columns"
      :rows="paged"
      :loading="loading"
      selectable
      fixed
      min-width="62rem"
      @row-click="openThesis"
    >
      <template #cell-code="{ row }">
        <div class="flex flex-col items-start gap-1.5">
          <span class="font-mono text-[11.5px] font-semibold text-text">{{ row.code }}</span>
          <UiStatusBadge :status="row.status" size="sm" />
        </div>
      </template>

      <template #cell-title="{ row }">
        <p class="line-clamp-2 text-[13px] leading-snug font-medium text-text">{{ row.title }}</p>
        <div class="mt-1 flex flex-wrap items-center gap-1.5">
          <span class="text-[11.5px] text-text-subtle">{{ row.line }} · {{ row.modality }}</span>
          <UiBadge v-if="row.openObservations" tone="warning" size="sm" icon="message-square">
            {{ row.openObservations }}
          </UiBadge>
        </div>
      </template>

      <template #cell-student="{ row }">
        <div class="flex items-center gap-2">
          <UiAvatar :name="row.student" size="sm" />
          <span class="min-w-0">
            <span class="block truncate text-[12.5px] font-medium text-text">
              {{ row.student }}
            </span>
            <span class="block font-mono text-[10.5px] text-text-subtle">
              {{ row.studentCode }}
            </span>
            <span
              v-if="row.advisor"
              class="mt-0.5 block truncate text-[11.5px] text-text-muted"
              :title="row.advisor"
            >
              {{ row.advisor }}
            </span>
            <UiBadge v-else tone="danger" size="sm" icon="user-plus" class="mt-1">
              Sin asesor
            </UiBadge>
          </span>
        </div>
      </template>

      <template #cell-progress="{ row }">
        <UiProgress :value="row.progress" size="xs" :tone="progressTone(row)" show-value />
      </template>

      <template #cell-updatedAt="{ row }">
        <span class="text-[12px] text-text-muted" :title="formatDateTime(row.updatedAt)">
          {{ formatRelative(row.updatedAt) }}
        </span>
      </template>

      <template #cell-actions="{ row }">
        <div class="flex items-center justify-end gap-1" @click.stop>
          <UiTooltip content="Abrir expediente">
            <UiIconButton
              icon="external-link"
              label="Abrir expediente"
              size="sm"
              @click="openThesis(row)"
            />
          </UiTooltip>

          <UiDropdown
            align="end"
            :items="rowMenu"
            label="Acciones del expediente"
            @select="(item: DropdownItem) => onRowMenu(row, item)"
          >
            <template #trigger>
              <UiIconButton icon="more-vertical" label="Más acciones" size="sm" />
            </template>
          </UiDropdown>
        </div>
      </template>

      <template #empty>
        <UiEmptyState
          icon="search"
          title="Ningún expediente coincide"
          description="Prueba con otros filtros o limpia la búsqueda para ver todo el periodo."
        >
          <UiButton v-if="hasFilters" size="sm" variant="secondary" icon="x" @click="clearFilters">
            Limpiar filtros
          </UiButton>
        </UiEmptyState>
      </template>

      <template #footer>
        <UiPagination v-model="page" :total="sorted.length" :per-page="perPage" />
      </template>
    </UiTable>

    <!-- ── Modal: asignar asesor en masa ────────────────── -->
    <UiModal
      v-model:open="advisorModalOpen"
      title="Asignar asesor"
      description="El docente quedará como asesor principal de las tesis seleccionadas que aún no tienen uno."
      icon="user-check"
      size="md"
    >
      <div class="flex flex-col gap-4">
        <p class="text-[13px] text-text-muted">
          <span class="font-semibold text-text">{{ selectedWithoutAdvisor.length }}</span>
          tesis sin asesor de {{ selected.length }} seleccionada{{ selected.length === 1 ? '' : 's' }}.
          <template v-if="selected.length > selectedWithoutAdvisor.length">
            Las que ya tienen asesor se omiten.
          </template>
        </p>

        <UiSelect
          v-model="advisorChoice"
          label="Asesor"
          required
          :options="advisorChoiceOptions"
          placeholder="Selecciona un docente"
        />

        <UiAlert
          v-if="chosenAdvisor && selectedWithoutAdvisor.length > remainingQuota"
          tone="warning"
          icon="alert-triangle"
          title="No alcanza el cupo"
        >
          {{ chosenAdvisor.name }} tiene {{ remainingQuota }} lugar{{ remainingQuota === 1 ? '' : 'es' }} libre{{ remainingQuota === 1 ? '' : 's' }}:
          las demás asignaciones serán rechazadas.
        </UiAlert>
      </div>

      <template #footer>
        <UiButton variant="ghost" :disabled="advisorSaving" @click="advisorModalOpen = false">Cancelar</UiButton>
        <UiButton icon="check" :loading="advisorSaving" :disabled="!advisorChoice" @click="assignAdvisor">
          Asignar a {{ selectedWithoutAdvisor.length }} tesis
        </UiButton>
      </template>
    </UiModal>

    <RegistrarPropuestaModal
      v-model:open="proposalOpen"
      @created="(t) => router.push({ name: 'tesis-detalle', params: { id: t.id } })"
    />
  </div>
</template>
