<script setup lang="ts">
import { useRouter } from 'vue-router'
import RegistrarPropuestaModal from '@/components/RegistrarPropuestaModal.vue'
import { exportarXlsx, imprimirDocumento } from '@/lib/exportar'
import { computed, onMounted, ref } from 'vue'
import { api, apiErrorMessage, listarTodo } from '@/lib/api'
import { backendEnabled } from '@/lib/config'
import { asesorDe, type AsesorCargaApi, type TesisApiCompleta } from '@/lib/tesis-api'
import {
  UiAlert,
  UiAvatar,
  UiBadge,
  UiBarChart,
  UiButton,
  UiCard,
  UiDonutChart,
  UiDropdown,
  UiIcon,
  UiIconButton,
  UiPageHeader,
  UiProgress,
  UiStatCard,
  UiStatusBadge,
  UiTable,
  UiTabs,
  UiTimeline,
  UiTooltip,
  formatDateTime,
  formatRelative,
  thesisFlow,
  thesisStatusMeta,
  useToast,
  type BadgeTone,
  type ChartDatum,
  type DropdownItem,
  type IconName,
  type TabItem,
  type TableColumn,
  type ThesisStatus,
  type TimelineItem,
} from '@/ui'

const toast = useToast()
const router = useRouter()

// ── Registro de propuesta (solo coordinación) ──────────────
const proposalOpen = ref(false)
const period = '2026-II'

/** ISO desplazado en días respecto a ahora; los plazos se leen en relativo. */
function inDays(days: number, hour = 17, minute = 0): string {
  const date = new Date()
  date.setDate(date.getDate() + days)
  date.setHours(hour, minute, 0, 0)
  return date.toISOString()
}

const daysTo = (iso: string) => Math.ceil((new Date(iso).getTime() - Date.now()) / 86_400_000)

function dueTone(iso: string): BadgeTone {
  if (backendEnabled) return 'neutral'
  const left = daysTo(iso)
  if (left < 0) return 'danger'
  if (left <= 3) return 'warning'
  return 'neutral'
}

// ── Indicadores ────────────────────────────────────────────

interface StatTile {
  label: string
  value: string | number
  icon: IconName
  tone: 'primary' | 'accent' | 'success' | 'warning' | 'danger' | 'violet' | 'neutral'
  delta?: number
  deltaLabel?: string
  hint?: string
  /** El delta negativo es la buena noticia (tiempos de atención) */
  inverse?: boolean
}

const seedStats: StatTile[] = [
  {
    label: 'Expedientes activos',
    value: 46,
    icon: 'book-open',
    tone: 'primary',
    delta: 9,
    deltaLabel: 'vs. 2026-I',
  },
  {
    label: 'Informes en revisión',
    value: 11,
    icon: 'eye',
    tone: 'warning',
    delta: 22,
    deltaLabel: 'últimos 30 días',
  },
  {
    label: 'Defensas del mes',
    value: 7,
    icon: 'calendar-check',
    tone: 'accent',
    hint: '3 pendientes de acta',
  },
  {
    label: 'Tiempo medio de dictamen',
    value: '6,4 d',
    icon: 'clock',
    tone: 'success',
    delta: -18,
    deltaLabel: 'vs. 2026-I',
    inverse: true,
  },
]

// ── Datos de la API ────────────────────────────────────────

interface DefenseApi {
  id: string
  startsAt: string
  mode: 'presencial' | 'virtual'
  place: string
  status: 'programada' | 'realizada'
  thesis: { id: string; code: string; title: string }
  student: { name: string }
  jury: { name: string }[]
  acta: { closed: boolean }
}

const thesesApi = ref<TesisApiCompleta[]>([])
const defensesApi = ref<DefenseApi[]>([])
const advisorsApi = ref<AsesorCargaApi[]>([])
const verdictCounts = ref({ aprobado: 0, observado: 0, desaprobado: 0 })
const loading = ref(backendEnabled)
const loadError = ref('')
const lastUpdated = ref(new Date())

const CLOSED: ThesisStatus[] = ['aprobada', 'desaprobada', 'archivada']
/** Estados en los que ya hubo (o puede haber) dictámenes del jurado. */
const JUDGED: ThesisStatus[] = ['jurado', 'sustentacion', 'observada', 'aprobada', 'desaprobada']

async function loadAll() {
  if (!backendEnabled) return
  loading.value = true
  loadError.value = ''
  try {
    const [theses, defenseList, load] = await Promise.all([
      listarTodo<TesisApiCompleta>('/theses'),
      listarTodo<DefenseApi>('/defenses'),
      api.get<{ data: AsesorCargaApi[] }>('/advisors/load').then((r) => r.data.data),
    ])

    // Dictámenes de la ronda más reciente de cada tesis que ya pasó por el jurado.
    const rounds = await Promise.all(
      theses
        .filter((t) => JUDGED.includes(t.status))
        .map((t) =>
          api
            .get<{ rounds: { evaluations: { verdict: keyof typeof verdictCounts.value | null }[] }[] }>(`/theses/${t.id}/evaluations`)
            .then((r) => r.data.rounds[0]?.evaluations ?? [])
            .catch(() => []),
        ),
    )
    const counts = { aprobado: 0, observado: 0, desaprobado: 0 }
    for (const evaluation of rounds.flat()) if (evaluation.verdict) counts[evaluation.verdict] += 1

    thesesApi.value = theses
    defensesApi.value = defenseList
    advisorsApi.value = load
    verdictCounts.value = counts
    lastUpdated.value = new Date()
  } catch (error) {
    loadError.value = apiErrorMessage(error, 'No se pudo cargar el panel.')
  } finally {
    loading.value = false
  }
}

onMounted(loadAll)

const sameMonth = (iso: string, ref: Date) => {
  const date = new Date(iso)
  return date.getMonth() === ref.getMonth() && date.getFullYear() === ref.getFullYear()
}

const stats = computed<StatTile[]>(() => {
  if (!backendEnabled) return seedStats
  const theses = thesesApi.value
  const monthDefenses = defensesApi.value.filter((d) => sameMonth(d.startsAt, new Date()))
  const withoutActa = defensesApi.value.filter((d) => d.status === 'realizada' && !d.acta.closed).length
  const withoutAdvisor = theses.filter((t) => !asesorDe(t) && !CLOSED.includes(t.status)).length
  return [
    { label: 'Expedientes activos', value: theses.filter((t) => !CLOSED.includes(t.status)).length, icon: 'book-open', tone: 'primary' },
    { label: 'Informes en revisión', value: theses.filter((t) => t.status === 'en_revision').length, icon: 'eye', tone: 'warning' },
    {
      label: 'Defensas del mes',
      value: monthDefenses.length,
      icon: 'calendar-check',
      tone: 'accent',
      hint: `${withoutActa} pendiente${withoutActa === 1 ? '' : 's'} de acta`,
    },
    {
      label: 'Propuestas sin asesor',
      value: withoutAdvisor,
      icon: 'user-plus',
      tone: withoutAdvisor ? 'danger' : 'success',
    },
  ]
})

// ── Embudo del periodo ─────────────────────────────────────

const seedFunnelCounts: Partial<Record<ThesisStatus, number>> = {
  propuesta: 8,
  tema_aprobado: 6,
  en_desarrollo: 14,
  en_revision: 11,
  jurado: 5,
  sustentacion: 2,
  aprobada: 19,
}

const funnelCounts = computed<Partial<Record<ThesisStatus, number>>>(() => {
  if (!backendEnabled) return seedFunnelCounts
  const counts: Partial<Record<ThesisStatus, number>> = {}
  for (const t of thesesApi.value) counts[t.status] = (counts[t.status] ?? 0) + 1
  return counts
})

const funnel = computed(() =>
  thesisFlow.map((status) => ({
    status,
    count: funnelCounts.value[status] ?? 0,
    meta: thesisStatusMeta[status],
  })),
)

const funnelChart = computed<ChartDatum[]>(() =>
  funnel.value.map((stage) => ({
    key: stage.status,
    label: stage.meta.label,
    value: stage.count,
    hint: stage.meta.hint,
  })),
)

// ── Defensas por mes (últimos seis) ──────────────────

const monthName = new Intl.DateTimeFormat('es-PE', { month: 'short' })
const seedPerMonth = [3, 4, 2, 5, 6, 7]
const defensesPerMonth = computed<ChartDatum[]>(() =>
  seedPerMonth.map((seed, i) => {
    const date = new Date()
    date.setDate(1)
    date.setMonth(date.getMonth() - (5 - i))
    const label = monthName.format(date).replace('.', '')
    const value = backendEnabled
      ? defensesApi.value.filter((d) => d.status === 'realizada' && sameMonth(d.startsAt, date)).length
      : seed
    return {
      key: `${date.getFullYear()}-${date.getMonth()}`,
      label: label.charAt(0).toUpperCase() + label.slice(1),
      value,
      hint: i === 5 ? 'Mes en curso' : undefined,
    }
  }),
)

// ── Dictámenes del jurado en el periodo ────────────────────

const verdicts = computed<ChartDatum[]>(() => {
  const v = backendEnabled ? verdictCounts.value : { aprobado: 14, observado: 6, desaprobado: 1 }
  return [
    { key: 'aprobado', label: 'Aprobados', value: v.aprobado, color: 'good', icon: 'check-circle' },
    { key: 'observado', label: 'Observados', value: v.observado, color: 'warning', icon: 'alert-triangle' },
    { key: 'desaprobado', label: 'Desaprobados', value: v.desaprobado, color: 'critical', icon: 'x-circle' },
  ]
})

// ── Bandeja de pendientes ──────────────────────────────────

type PendingKind = 'dictamen' | 'revision' | 'jurado' | 'programar'

interface PendingItem {
  id: string
  code: string
  title: string
  student: string
  advisor: string
  status: ThesisStatus
  dueAt: string
  kind: PendingKind
}

const seedPending: PendingItem[] = [
  {
    id: 'p1',
    code: 'EXP-2026-0203',
    title: 'Visión por computadora para el conteo de aforo en bibliotecas universitarias',
    student: 'Óscar Benavides Calla',
    advisor: 'Sin asesor asignado',
    status: 'propuesta',
    dueAt: inDays(2),
    kind: 'dictamen',
  },
  {
    id: 'p2',
    code: 'EXP-2026-0202',
    title: 'Gobierno de datos bajo COBIT 2019 para la Oficina de Tecnologías de Información',
    student: 'Nayeli Vargas Chambi',
    advisor: 'Mg. Sofía Ninaja Apaza',
    status: 'propuesta',
    dueAt: inDays(6),
    kind: 'dictamen',
  },
  {
    id: 'p3',
    code: 'EXP-2026-0201',
    title: 'Asistente conversacional con recuperación aumentada para trámites académicos',
    student: 'Brian Zapata Cutipa',
    advisor: 'Dr. Hernán Cáceres Loayza',
    status: 'propuesta',
    dueAt: inDays(-1),
    kind: 'dictamen',
  },
  {
    id: 'p4',
    code: 'EXP-2026-0179',
    title: 'Automatización de constancias académicas mediante RPA y firma electrónica',
    student: 'Camila Abarca Ruelas',
    advisor: 'Mg. Sofía Ninaja Apaza',
    status: 'en_revision',
    dueAt: inDays(2),
    kind: 'revision',
  },
  {
    id: 'p5',
    code: 'EXP-2026-0191',
    title: 'Modelo predictivo de deserción universitaria con aprendizaje supervisado',
    student: 'Diego Mamani Peralta',
    advisor: 'Mg. Carla Meneses Villar',
    status: 'en_revision',
    dueAt: inDays(4),
    kind: 'revision',
  },
  {
    id: 'p6',
    code: 'EXP-2026-0163',
    title: 'Migración del repositorio institucional a una arquitectura en la nube',
    student: 'Paola Choquehuanca Lipe',
    advisor: 'Dr. Edwin Quispe Mamani',
    status: 'observada',
    dueAt: inDays(-4),
    kind: 'revision',
  },
  {
    id: 'p7',
    code: 'EXP-2026-0176',
    title: 'Tablero analítico para el seguimiento de indicadores de titulación',
    student: 'Jhonatan Arapa Yupanqui',
    advisor: 'Mg. Carla Meneses Villar',
    status: 'jurado',
    dueAt: inDays(8),
    kind: 'jurado',
  },
  {
    id: 'p8',
    code: 'EXP-2026-0185',
    title: 'Pipeline de integración continua con contenedores para laboratorios',
    student: 'Fiorella Núñez Tapia',
    advisor: 'Dr. Edwin Quispe Mamani',
    status: 'en_revision',
    dueAt: inDays(11),
    kind: 'jurado',
  },
  {
    id: 'p9',
    code: 'EXP-2026-0190',
    title: 'Clasificación de incidencias de mesa de ayuda con procesamiento de lenguaje natural',
    student: 'Sebastián Rojas Inquilla',
    advisor: 'Dr. Hernán Cáceres Loayza',
    status: 'sustentacion',
    dueAt: inDays(5),
    kind: 'programar',
  },
]

/**
 * Con backend la bandeja se arma con el estado de cada expediente. La API no define plazos
 * reglamentarios, así que en lugar de «plazo» se muestra el último movimiento y no hay vencidos.
 */
const pending = computed<PendingItem[]>(() => {
  if (!backendEnabled) return seedPending
  const scheduled = new Set(defensesApi.value.map((d) => d.thesis.id))
  const kindOf = (t: TesisApiCompleta): PendingKind | null => {
    if (t.status === 'propuesta') return 'dictamen'
    if (t.status === 'observada') return 'revision'
    if (t.status === 'en_revision') return 'jurado'
    if (t.status === 'sustentacion' && !scheduled.has(t.id)) return 'programar'
    return null
  }
  return thesesApi.value.flatMap((t) => {
    const kind = kindOf(t)
    if (!kind) return []
    return [
      {
        id: t.id,
        code: t.code,
        title: t.title,
        student: t.student.name,
        advisor: asesorDe(t)?.name ?? 'Sin asesor asignado',
        status: t.status,
        dueAt: t.updatedAt,
        kind,
      },
    ]
  })
})

const count = (kind: PendingKind) => pending.value.filter((item) => item.kind === kind).length

const tabs = computed<TabItem[]>(() => [
  { value: 'dictamen', label: 'Por dictaminar', icon: 'clipboard-list', count: count('dictamen') },
  { value: 'revision', label: backendEnabled ? 'Observadas' : 'Informes por revisar', icon: 'eye', count: count('revision') },
  { value: 'jurado', label: 'Jurado por designar', icon: 'scale', count: count('jurado') },
  {
    value: 'programar',
    label: 'Por programar',
    icon: 'calendar-check',
    count: count('programar'),
  },
])

const tab = ref<PendingKind>('dictamen')

const visible = computed(() =>
  [...pending.value.filter((item) => item.kind === tab.value)].sort(
    (a, b) => new Date(a.dueAt).getTime() - new Date(b.dueAt).getTime(),
  ),
)

const overdue = computed(() => (backendEnabled ? [] : pending.value.filter((item) => daysTo(item.dueAt) < 0)))

const columns = computed<TableColumn[]>(() => [
  { key: 'code', label: 'Expediente', width: '11rem' },
  { key: 'title', label: 'Tema' },
  { key: 'student', label: 'Estudiante', width: '14rem', hideOnMobile: true },
  { key: 'dueAt', label: backendEnabled ? 'Movimiento' : 'Plazo', width: '9rem', align: 'right' },
])

function openThesis(row: { id: string }) {
  router.push({ name: 'tesis-detalle', params: { id: row.id } })
}

/** Clic en la fila: las tesis por programar abren directamente el formulario de la defensa. */
function onRowClick(row: { id: string; kind?: PendingKind }) {
  if (row.kind === 'programar') router.push({ path: '/cronograma', query: { tesis: row.id } })
  else openThesis(row)
}

// ── Próximas defensas ────────────────────────────────

const seedDefenses = [
  {
    id: 'd1',
    code: 'EXP-2026-0190',
    title: 'Clasificación de incidencias de mesa de ayuda con PLN',
    student: 'Sebastián Rojas Inquilla',
    at: inDays(5, 15),
    place: 'Aula virtual — Zoom institucional',
    mode: 'virtual' as const,
    jury: ['Carla Meneses Villar', 'Lucía Paredes Rojas', 'Hernán Cáceres Loayza'],
  },
  {
    id: 'd2',
    code: 'EXP-2026-0188',
    title: 'Arquitectura de microservicios para la interoperabilidad académica',
    student: 'Mariana Huanca Ccama',
    at: inDays(19, 10),
    place: 'Auditorio A — Pabellón de Sistemas',
    mode: 'presencial' as const,
    jury: ['Raúl Ticona Flores', 'Sofía Ninaja Apaza', 'Edwin Quispe Mamani'],
  },
  {
    id: 'd3',
    code: 'EXP-2026-0176',
    title: 'Tablero analítico de indicadores de titulación',
    student: 'Jhonatan Arapa Yupanqui',
    at: inDays(26, 11),
    place: 'Sala de grados — Biblioteca central',
    mode: 'presencial' as const,
    jury: ['Edwin Quispe Mamani', 'Hernán Cáceres Loayza', 'Carla Meneses Villar'],
  },
]

const defenses = computed(() =>
  backendEnabled
    ? defensesApi.value
        .filter((d) => d.status === 'programada')
        .sort((a, b) => a.startsAt.localeCompare(b.startsAt))
        .slice(0, 3)
        .map((d) => ({
          id: d.id,
          code: d.thesis.code,
          title: d.thesis.title,
          student: d.student.name,
          at: d.startsAt,
          place: d.place,
          mode: d.mode,
          jury: d.jury.map((j) => j.name),
        }))
    : seedDefenses,
)

// ── Carga de asesores ──────────────────────────────────────

const seedAdvisorLoad = [
  { name: 'Dr. Raúl Ticona Flores', load: 8, capacity: 8 },
  { name: 'Dr. Edwin Quispe Mamani', load: 7, capacity: 8 },
  { name: 'Dr. Hernán Cáceres Loayza', load: 6, capacity: 8 },
  { name: 'Mg. Carla Meneses Villar', load: 5, capacity: 8 },
  { name: 'Mg. Sofía Ninaja Apaza', load: 4, capacity: 8 },
  { name: 'Mg. Lucía Paredes Rojas', load: 3, capacity: 8 },
]

const advisorLoad = computed(() => (backendEnabled ? advisorsApi.value : seedAdvisorLoad))

const withoutQuota = computed(
  () => advisorLoad.value.filter((advisor) => advisor.load >= advisor.capacity).length,
)

function loadTone(pct: number) {
  if (pct >= 100) return 'danger' as const
  if (pct >= 85) return 'warning' as const
  return 'accent' as const
}

// ── Actividad reciente ─────────────────────────────────────

const seedActivity: TimelineItem[] = [
  {
    id: 1,
    title: 'Informe final cargado · EXP-2026-0191',
    description: 'Versión 2 con la matriz de confusión de los tres modelos comparados.',
    date: inDays(0, 11, 5),
    actor: 'Diego Mamani Peralta',
    actorRole: 'Estudiante',
    icon: 'upload',
    tone: 'accent',
  },
  {
    id: 2,
    title: 'Observación registrada · EXP-2026-0179',
    description: 'Falta el consentimiento informado de la oficina evaluada.',
    date: inDays(-1, 9, 10),
    actor: 'Mg. Sofía Ninaja Apaza',
    actorRole: 'Asesora',
    icon: 'message-square',
    tone: 'warning',
  },
  {
    id: 3,
    title: 'Jurado designado · EXP-2026-0176',
    description: 'Dr. Quispe (presidente), Dr. Cáceres (secretario), Mg. Meneses (vocal).',
    date: inDays(-3, 18, 30),
    actor: 'Mg. José Alaniz Ramayo',
    actorRole: 'Coordinación',
    icon: 'scale',
    tone: 'primary',
  },
  {
    id: 4,
    title: 'Tema aprobado · EXP-2026-0185',
    description: 'Dictamen favorable; el expediente pasa a desarrollo.',
    date: inDays(-6, 12),
    actor: 'Mg. José Alaniz Ramayo',
    actorRole: 'Coordinación',
    icon: 'check-circle',
    tone: 'success',
  },
]

/** Con backend, la actividad son los últimos movimientos de los expedientes (no hay auditoría aún). */
const activity = computed<TimelineItem[]>(() =>
  backendEnabled
    ? [...thesesApi.value]
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
        .slice(0, 5)
        .map((t) => ({
          id: t.id,
          title: `${thesisStatusMeta[t.status].label} · ${t.code}`,
          description: t.title,
          date: t.updatedAt,
          actor: t.student.name,
          actorRole: 'Estudiante',
          icon: thesisStatusMeta[t.status].icon,
          tone: 'primary' as const,
        }))
    : seedActivity,
)

const exportMenu: DropdownItem[] = [
  { header: 'Descargar' },
  { label: 'Resumen del periodo (PDF)', icon: 'file-text', value: 'summary' },
  { label: 'Expedientes activos (XLSX)', icon: 'bar-chart', value: 'active' },
  { label: 'Cronograma de defensas (PDF)', icon: 'calendar', value: 'defenses' },
]

function blocked() {
  toast.error('El navegador bloqueó la ventana', { description: 'Permite las ventanas emergentes para imprimir.' })
}

async function onExport(item: DropdownItem) {
  if (item.value === 'summary') {
    const ok = imprimirDocumento({
      titulo: 'Resumen del periodo',
      subtitulo: `Al ${formatDateTime(lastUpdated.value)}`,
      datos: stats.value.map((s) => [s.label, String(s.value)] as [string, string]),
      columnas: ['Etapa', 'Expedientes'],
      filas: funnel.value.map((f) => [f.meta.label, f.count]),
    })
    if (!ok) blocked()
  } else if (item.value === 'active') {
    const active = backendEnabled
      ? thesesApi.value
          .filter((t) => !['aprobada', 'desaprobada', 'archivada'].includes(t.status))
          .map((t) => ({ code: t.code, title: t.title, student: t.student.name, advisor: asesorDe(t)?.name ?? 'Sin asesor', status: t.status, updatedAt: t.updatedAt }))
      : pending.value.map((p) => ({ code: p.code, title: p.title, student: p.student, advisor: p.advisor, status: p.status, updatedAt: p.dueAt }))
    if (!active.length) {
      toast.info('Nada que exportar', { description: 'No hay expedientes activos.' })
      return
    }
    try {
      await exportarXlsx('expedientes-activos', 'Activos', [
        { titulo: 'Expediente', valor: (t) => t.code, ancho: 16 },
        { titulo: 'Título', valor: (t) => t.title, ancho: 60 },
        { titulo: 'Estudiante', valor: (t) => t.student, ancho: 30 },
        { titulo: 'Asesor', valor: (t) => t.advisor, ancho: 30 },
        { titulo: 'Estado', valor: (t) => thesisStatusMeta[t.status].label, ancho: 16 },
        { titulo: 'Último movimiento', valor: (t) => formatDateTime(t.updatedAt), ancho: 20 },
      ], active)
    } catch {
      toast.error('No se pudo generar el archivo')
    }
  } else if (item.value === 'defenses') {
    const list = backendEnabled
      ? defensesApi.value
          .filter((d) => d.status === 'programada')
          .sort((a, b) => a.startsAt.localeCompare(b.startsAt))
          .map((d) => ({ code: d.thesis.code, student: d.student.name, at: d.startsAt, place: d.place, jury: d.jury.map((j) => j.name) }))
      : seedDefenses
    const ok = imprimirDocumento({
      titulo: 'Cronograma de defensas',
      subtitulo: `${list.length} programada${list.length === 1 ? '' : 's'}`,
      columnas: ['Fecha', 'Expediente', 'Estudiante', 'Lugar', 'Jurado'],
      filas: list.map((d) => [formatDateTime(d.at), d.code, d.student, d.place, d.jury.join(', ')]),
    })
    if (!ok) blocked()
  }
}

function notImplemented(what: string) {
  toast.info(what, { description: 'Se habilitará al conectar el backend.', icon: 'info' })
}
</script>

<template>
  <div class="flex flex-col gap-6">
    <UiPageHeader
      title="Panel de coordinación"
      :description="`Estado del flujo de tesis en el periodo ${period}, con los expedientes que esperan una acción tuya.`"
      icon="layout-dashboard"
    >
      <template #meta>
        <UiBadge tone="primary" icon="calendar">Periodo {{ period }}</UiBadge>
        <UiBadge tone="teal" icon="clipboard-list">Coordinación</UiBadge>
        <UiBadge tone="outline" icon="history">
          Actualizado {{ formatRelative(lastUpdated) }}
        </UiBadge>
      </template>

      <template #actions>
        <UiTooltip content="Recargar indicadores">
          <UiIconButton
            icon="refresh-cw"
            label="Recargar"
            variant="secondary"
            :loading="loading"
            @click="loadAll"
          />
        </UiTooltip>

        <UiDropdown align="end" :items="exportMenu" label="Exportar" @select="onExport">
          <template #trigger>
            <UiButton variant="secondary" icon="download" icon-right="chevron-down">
              Exportar
            </UiButton>
          </template>
        </UiDropdown>

        <UiButton icon="plus" @click="proposalOpen = true">
          Nueva propuesta
        </UiButton>
      </template>
    </UiPageHeader>

    <UiAlert v-if="loadError" tone="danger" title="No se pudo cargar">
      {{ loadError }}
    </UiAlert>

    <!-- ── Aviso de plazos vencidos ─────────────────────── -->
    <UiAlert
      v-if="overdue.length"
      tone="warning"
      title="Hay expedientes con plazo reglamentario vencido"
      icon="alert-triangle"
    >
      {{ overdue.length }} expediente{{ overdue.length === 1 ? '' : 's' }} superó el plazo de
      atención. El más atrasado es
      <span class="font-semibold">{{ overdue[0].code }}</span>, vencido
      {{ formatRelative(overdue[0].dueAt) }}.

      <template #actions>
        <UiButton size="sm" variant="secondary" @click="tab = overdue[0].kind">
          Ver en la bandeja
        </UiButton>
      </template>
    </UiAlert>

    <!-- ── Indicadores ──────────────────────────────────── -->
    <section class="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <UiStatCard
        v-for="stat in stats"
        :key="stat.label"
        :label="stat.label"
        :value="stat.value"
        :icon="stat.icon"
        :tone="stat.tone"
        :delta="stat.delta"
        :delta-label="stat.deltaLabel"
        :hint="stat.hint"
        :inverse="stat.inverse"
      />
    </section>

    <!-- ── Embudo del flujo ─────────────────────────────── -->
    <UiCard
      title="Embudo del periodo"
      description="Expedientes en cada etapa del flujo, según el último movimiento registrado."
      icon="workflow"
    >
      <template #actions>
        <UiButton variant="link" size="sm" to="/tesis">
          Ver detalle
        </UiButton>
      </template>

      <UiBarChart
        :items="funnelChart"
        label="Expedientes por etapa del flujo"
        orientation="vertical"
        value-label="Expedientes"
        :height="190"
      />
    </UiCard>

    <!-- ── Bandeja de pendientes ────────────────────────── -->
    <UiCard
      title="Bandeja de pendientes"
      description="Expedientes que esperan una acción de coordinación."
      icon="inbox"
      padding="none"
      flush-header
    >
      <template #actions>
        <UiBadge v-if="!backendEnabled" tone="danger" icon="alert-circle">{{ overdue.length }} vencidos</UiBadge>
      </template>

      <div class="px-5 pt-1 pb-4">
        <UiTabs v-model="tab" :items="tabs" variant="segmented" size="sm" />
      </div>

      <UiTable
        :columns="columns"
        :rows="visible"
        :loading="loading"
        compact
        min-width="46rem"
        empty-title="Nada pendiente aquí"
        empty-description="Cuando llegue un expediente a esta etapa aparecerá en la bandeja."
        empty-icon="check-circle"
        class="rounded-none! border-x-0! border-b-0! shadow-none!"
        @row-click="onRowClick"
      >
        <template #cell-code="{ row }">
          <div class="flex flex-col items-start gap-1">
            <span class="font-mono text-[11.5px] font-semibold text-text">{{ row.code }}</span>
            <UiStatusBadge :status="row.status" size="sm" />
          </div>
        </template>

        <template #cell-title="{ row }">
          <p class="line-clamp-2 text-[13px] leading-snug text-text">{{ row.title }}</p>
          <p class="mt-0.5 truncate text-[11.5px] text-text-subtle">{{ row.advisor }}</p>
        </template>

        <template #cell-student="{ row }">
          <div class="flex items-center gap-2">
            <UiAvatar :name="row.student" size="xs" />
            <span class="truncate text-[12.5px] text-text-muted">{{ row.student }}</span>
          </div>
        </template>

        <template #cell-dueAt="{ row }">
          <UiBadge :tone="dueTone(row.dueAt)" size="sm" icon="clock">
            {{ formatRelative(row.dueAt) }}
          </UiBadge>
        </template>

        <template #actions="{ row }">
          <div class="flex items-center justify-end gap-1">
            <UiTooltip content="Abrir expediente">
              <UiIconButton icon="external-link" label="Abrir expediente" size="sm" @click.stop="openThesis(row)" />
            </UiTooltip>
          </div>
        </template>
      </UiTable>

      <template #footer>
        <p class="flex-1 text-[12px] text-text-muted">
          {{ visible.length }} de {{ pending.length }} pendientes en total
        </p>
        <UiButton variant="link" size="sm" to="/tesis">
          Ir al listado completo
        </UiButton>
      </template>
    </UiCard>

    <!-- ── Tendencia y resultados ──────────────────────── -->
    <div class="grid items-start gap-5 lg:grid-cols-5">
      <UiCard
        class="min-w-0 lg:col-span-3"
        title="Defensas por mes"
        description="Últimos seis meses, incluido el mes en curso."
        icon="calendar-check"
      >
        <UiBarChart
          :items="defensesPerMonth"
          label="Defensas realizadas por mes"
          orientation="vertical"
          value-label="Defensas"
          :height="170"
        />
      </UiCard>

      <UiCard
        class="min-w-0 lg:col-span-2"
        title="Dictámenes del jurado"
        :description="`Periodo ${period}.`"
        icon="scale"
      >
        <UiDonutChart :items="verdicts" label="Dictámenes del jurado en el periodo" center-label="Dictámenes" :size="152" />
      </UiCard>
    </div>

    <!-- ── Defensas · carga · actividad ───────────── -->
    <div class="grid items-start gap-5 lg:grid-cols-2 xl:grid-cols-3">
      <UiCard title="Próximas defensas" icon="calendar-check">
        <template #actions>
          <UiIconButton
            icon="calendar"
            label="Ver cronograma"
            size="sm"
            @click="router.push('/gestion/sustentaciones')"
          />
        </template>
  
        <ul class="flex flex-col gap-3">
          <li
            v-for="defense in defenses"
            :key="defense.id"
            class="rounded-xl border border-border bg-surface-2 p-3.5 transition-colors hover:border-border-strong"
          >
            <div class="flex items-start justify-between gap-2">
              <span class="font-mono text-[11px] font-semibold text-text-muted">
                {{ defense.code }}
              </span>
              <UiBadge :tone="defense.mode === 'virtual' ? 'info' : 'teal'" size="sm">
                {{ defense.mode === 'virtual' ? 'Virtual' : 'Presencial' }}
              </UiBadge>
            </div>
  
            <p class="mt-1.5 line-clamp-2 text-[13px] leading-snug font-medium text-text">
              {{ defense.title }}
            </p>
  
            <dl class="mt-2 flex flex-col gap-1 text-[11.5px] text-text-muted">
              <div class="flex items-center gap-1.5">
                <UiIcon name="clock" :size="12" class="shrink-0 text-text-subtle" />
                <dt class="sr-only">Fecha</dt>
                <dd>
                  {{ formatDateTime(defense.at) }}
                  <span class="text-text-subtle">· {{ formatRelative(defense.at) }}</span>
                </dd>
              </div>
              <div class="flex items-center gap-1.5">
                <UiIcon name="map-pin" :size="12" class="shrink-0 text-text-subtle" />
                <dt class="sr-only">Lugar</dt>
                <dd class="truncate">{{ defense.place }}</dd>
              </div>
              <div class="flex items-center gap-1.5">
                <UiIcon name="graduation-cap" :size="12" class="shrink-0 text-text-subtle" />
                <dt class="sr-only">Estudiante</dt>
                <dd class="truncate">{{ defense.student }}</dd>
              </div>
            </dl>
  
            <div class="mt-2.5 flex items-center justify-between gap-2">
              <div class="flex items-center -space-x-1.5">
                <UiTooltip v-for="member in defense.jury" :key="member" :content="member">
                  <UiAvatar :name="member" size="xs" ring />
                </UiTooltip>
              </div>
  
              <UiButton
                variant="link"
                size="xs"
                @click="router.push('/gestion/actas')"
              >
                Ver acta
              </UiButton>
            </div>
          </li>
        </ul>
      </UiCard>

      <UiCard
        title="Carga de asesores"
        description="Tesis a cargo frente al tope reglamentario de ocho por docente."
        icon="user-check"
      >
        <ul class="flex flex-col gap-3.5">
          <li v-for="advisor in advisorLoad" :key="advisor.name">
            <div class="mb-1.5 flex items-center justify-between gap-3">
              <div class="flex min-w-0 items-center gap-2">
                <UiAvatar :name="advisor.name" size="xs" />
                <span class="truncate text-[13px] font-medium text-text">{{ advisor.name }}</span>
              </div>

              <span class="shrink-0 text-[12px] tabular-nums text-text-muted">
                {{ advisor.load }} / {{ advisor.capacity }}
                <span
                  v-if="advisor.load >= advisor.capacity"
                  class="ml-1.5 font-semibold text-danger"
                >
                  sin cupo
                </span>
              </span>
            </div>

            <UiProgress
              :value="advisor.load"
              :max="advisor.capacity"
              size="xs"
              :tone="loadTone((advisor.load / advisor.capacity) * 100)"
            />
          </li>
        </ul>

        <template #footer>
          <p class="flex-1 text-[12px] text-text-muted">
            {{ withoutQuota }} docente{{ withoutQuota === 1 ? '' : 's' }} sin cupo disponible
          </p>
          <UiButton variant="link" size="sm" @click="notImplemented('Asignación de asesores')">
            Reasignar
          </UiButton>
        </template>
      </UiCard>

      <UiCard title="Actividad reciente" icon="history">
        <template #actions>
          <UiButton variant="link" size="sm" @click="router.push('/auditoria')">
            Auditoría
          </UiButton>
        </template>

        <UiTimeline :items="activity" relative compact />
      </UiCard>
    </div>

    <RegistrarPropuestaModal
      v-model:open="proposalOpen"
      @created="(t) => router.push({ name: 'tesis-detalle', params: { id: t.id } })"
    />
  </div>
</template>
