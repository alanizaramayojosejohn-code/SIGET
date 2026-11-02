<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useAuthStore } from '@/stores/auth'
import {
  UiAvatar,
  UiBadge,
  UiButton,
  UiCard,
  UiDropdown,
  UiEmptyState,
  UiIcon,
  UiIconButton,
  UiInput,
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

const rows: Row[] = [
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
      ['por_sustentar', 'Por sustentar', 'scale'],
      ['cerradas', 'Cerradas', 'archive'],
    ] as const
  ).map(([value, label, icon]) => ({
    value,
    label,
    icon,
    count: rows.filter(scopeMatchers[value]).length,
  })),
)

const statusOptions: SelectOption[] = [
  { value: '', label: 'Todos los estados' },
  ...(Object.keys(thesisStatusMeta) as ThesisStatus[]).map((key) => ({
    value: key,
    label: thesisStatusMeta[key].label,
  })),
]

const lineOptions: SelectOption[] = [
  { value: '', label: 'Todas las líneas' },
  ...[...new Set(rows.map((row) => row.line))].sort().map((value) => ({ value, label: value })),
]

const advisorOptions: SelectOption[] = [
  { value: '', label: 'Todos los asesores' },
  ...[...new Set(rows.map((row) => row.advisor).filter((name): name is string => Boolean(name)))]
    .sort()
    .map((value) => ({ value, label: value })),
  { value: '__sin__', label: 'Sin asesor asignado' },
]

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

  return rows.filter((row) => {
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

const rowMenu: DropdownItem[] = [
  { header: 'Expediente' },
  { label: 'Abrir expediente', icon: 'external-link' },
  { label: 'Registrar observación', icon: 'message-square' },
  { label: 'Designar jurado', icon: 'scale' },
  { label: 'Programar sustentación', icon: 'calendar-check' },
  { divider: true },
  { label: 'Archivar', icon: 'archive', danger: true },
]

const crumbs = computed<Crumb[]>(() => [
  { label: 'Panel', to: `/${auth.user?.role ?? 'administrador'}`, icon: 'layout-dashboard' },
  { label: 'Tesis' },
])

const exportMenu: DropdownItem[] = [
  { header: 'Descargar' },
  { label: 'Resultado filtrado (XLSX)', icon: 'bar-chart' },
  { label: 'Listado oficial del periodo (PDF)', icon: 'file-text' },
]

function progressTone(row: Row) {
  if (row.status === 'desaprobada') return 'danger' as const
  if (row.status === 'aprobada') return 'success' as const
  if (row.status === 'observada') return 'warning' as const
  return 'accent' as const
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
        <UiDropdown align="end" :items="exportMenu" label="Exportar">
          <template #trigger>
            <UiButton variant="secondary" icon="download" icon-right="chevron-down">
              Exportar
            </UiButton>
          </template>
        </UiDropdown>

        <UiButton icon="plus" @click="notImplemented('Registro de propuesta')">
          Nueva propuesta
        </UiButton>
      </template>
    </UiPageHeader>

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

        <UiButton size="xs" variant="secondary" icon="scale" @click="notImplemented('Designación de jurado')">
          Designar jurado
        </UiButton>
        <UiButton size="xs" variant="secondary" icon="download" @click="notImplemented('Exportación de la selección')">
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
      selectable
      fixed
      min-width="62rem"
      @row-click="notImplemented('Detalle del expediente')"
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
              @click="notImplemented(`Expediente ${row.code}`)"
            />
          </UiTooltip>

          <UiDropdown align="end" :items="rowMenu" label="Acciones del expediente">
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
  </div>
</template>
