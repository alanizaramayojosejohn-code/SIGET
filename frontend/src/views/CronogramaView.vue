<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useAuthStore } from '@/stores/auth'
import { api, apiErrorMessage, listarTodo } from '@/lib/api'
import { backendEnabled } from '@/lib/config'
import { asesorDe, type TesisApiCompleta } from '@/lib/tesis-api'
import {
  UiAlert,
  UiAvatar,
  UiBadge,
  UiButton,
  UiCard,
  UiDescriptionList,
  UiEmptyState,
  UiIcon,
  UiInput,
  UiModal,
  UiPageHeader,
  UiRadioGroup,
  UiSelect,
  UiStatCard,
  UiStepper,
  UiTabs,
  UiTextarea,
  UiTimeline,
  UiTooltip,
  cn,
  formatDate,
  formatDateTime,
  formatRelative,
  thesisFlow,
  thesisStatusMeta,
  useToast,
  type BadgeTone,
  type Crumb,
  type DescriptionItem,
  type IconName,
  type SelectOption,
  type Step,
  type TabItem,
  type ThesisStatus,
  type TimelineItem,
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

// ── Hitos del periodo ────────────────────────────────────────

const seedMilestoneDates: Record<ThesisStatus, string> = {
  propuesta: inDays(-25),
  tema_aprobado: inDays(-15),
  en_desarrollo: inDays(-5),
  en_revision: inDays(10),
  jurado: inDays(20),
  sustentacion: inDays(35),
  aprobada: inDays(42),
  observada: inDays(-5),
  desaprobada: inDays(42),
  archivada: inDays(42),
}

const seedFunnelCounts: Partial<Record<ThesisStatus, number>> = {
  propuesta: 8,
  tema_aprobado: 6,
  en_desarrollo: 14,
  en_revision: 11,
  jurado: 5,
  sustentacion: 2,
  aprobada: 19,
}

/** Fecha límite de cada etapa. Con backend salen de los hitos del periodo (ver `loadAll`). */
const milestoneDates = ref<Partial<Record<ThesisStatus, string>>>(backendEnabled ? {} : seedMilestoneDates)
const funnelCounts = ref<Partial<Record<ThesisStatus, number>>>(backendEnabled ? {} : seedFunnelCounts)

const now = new Date()

const currentStageKey = computed<ThesisStatus>(() => {
  const next = thesisFlow.find((status) => {
    const due = milestoneDates.value[status]
    return due !== undefined && new Date(due) >= now
  })
  return next ?? thesisFlow[thesisFlow.length - 1]
})

const steps = computed<Step[]>(() =>
  thesisFlow.map((status) => {
    const due = milestoneDates.value[status]
    return {
      key: status,
      label: thesisStatusMeta[status].label,
      description: due ? formatDate(due) : 'Sin fecha',
      icon: thesisStatusMeta[status].icon,
    }
  }),
)

const selectedStage = ref<ThesisStatus>(currentStageKey.value)

function onStepSelect(step: Step) {
  selectedStage.value = step.key as ThesisStatus
}

const selectedStageMeta = computed(() => thesisStatusMeta[selectedStage.value])
const selectedStageCount = computed(() => funnelCounts.value[selectedStage.value] ?? 0)
const selectedStageDue = computed(() => milestoneDates.value[selectedStage.value])
const selectedStageIsPast = computed(() => selectedStageDue.value !== undefined && new Date(selectedStageDue.value) < now)

// ── Defensas programadas ───────────────────────────────

type DefenseStatus = 'programada' | 'realizada'
type DefenseMode = 'presencial' | 'virtual'

interface Defense {
  id: string
  code: string
  title: string
  student: string
  advisor: string
  at: string
  place: string
  mode: DefenseMode
  jury: string[]
  status: DefenseStatus
}

const seedDefenses: Defense[] = [
  {
    id: 'd1',
    code: 'EXP-2026-0190',
    title: 'Clasificación de incidencias de mesa de ayuda con procesamiento de lenguaje natural',
    student: 'Sebastián Rojas Inquilla',
    advisor: 'Dr. Hernán Cáceres Loayza',
    at: inDays(5, 15),
    place: 'Aula virtual — Zoom institucional',
    mode: 'virtual',
    jury: ['Carla Meneses Villar', 'Lucía Paredes Rojas', 'Hernán Cáceres Loayza'],
    status: 'programada',
  },
  {
    id: 'd2',
    code: 'EXP-2026-0188',
    title: 'Arquitectura de microservicios para la interoperabilidad de los sistemas académicos',
    student: 'Mariana Huanca Ccama',
    advisor: 'Dr. Edwin Quispe Mamani',
    at: inDays(19, 10),
    place: 'Auditorio A — Pabellón de Sistemas',
    mode: 'presencial',
    jury: ['Raúl Ticona Flores', 'Sofía Ninaja Apaza', 'Edwin Quispe Mamani'],
    status: 'programada',
  },
  {
    id: 'd3',
    code: 'EXP-2026-0176',
    title: 'Tablero analítico para el seguimiento de indicadores de titulación',
    student: 'Jhonatan Arapa Yupanqui',
    advisor: 'Mg. Carla Meneses Villar',
    at: inDays(26, 11),
    place: 'Sala de grados — Biblioteca central',
    mode: 'presencial',
    jury: ['Edwin Quispe Mamani', 'Hernán Cáceres Loayza', 'Carla Meneses Villar'],
    status: 'programada',
  },
  {
    id: 'd4',
    code: 'EXP-2026-0171',
    title: 'Segmentación de estudiantes por desempeño académico con agrupamiento difuso',
    student: 'Melisa Gutiérrez Pacho',
    advisor: 'Dr. Hernán Cáceres Loayza',
    at: inDays(-21, 12, 45),
    place: 'Sala de grados — Biblioteca central',
    mode: 'presencial',
    jury: ['Raúl Ticona Flores', 'Sofía Ninaja Apaza', 'Hernán Cáceres Loayza'],
    status: 'realizada',
  },
]
const defenses = ref<Defense[]>(backendEnabled ? [] : seedDefenses)

type Scope = 'proximas' | 'realizadas' | 'todas'
const scope = ref<Scope>('proximas')

const scopeMatchers: Record<Scope, (d: Defense) => boolean> = {
  proximas: (d) => d.status === 'programada',
  realizadas: (d) => d.status === 'realizada',
  todas: () => true,
}

const scopeTabs = computed<TabItem[]>(() => [
  { value: 'proximas', label: 'Próximas', icon: 'calendar-check', count: defenses.value.filter(scopeMatchers.proximas).length },
  { value: 'realizadas', label: 'Realizadas', icon: 'check-circle', count: defenses.value.filter(scopeMatchers.realizadas).length },
  { value: 'todas', label: 'Todas', icon: 'calendar', count: defenses.value.length },
])

const visibleDefenses = computed(() =>
  [...defenses.value]
    .filter(scopeMatchers[scope.value])
    .sort((a, b) => new Date(a.at).getTime() - new Date(b.at).getTime()),
)

const nextDefense = computed(() =>
  [...defenses.value]
    .filter((d) => d.status === 'programada')
    .sort((a, b) => new Date(a.at).getTime() - new Date(b.at).getTime())[0],
)

const thisMonthCount = computed(
  () =>
    defenses.value.filter((d) => {
      const date = new Date(d.at)
      return d.status === 'programada' && date.getMonth() === now.getMonth() && date.getFullYear() === now.getFullYear()
    }).length,
)

function modeTone(mode: DefenseMode): BadgeTone {
  return mode === 'virtual' ? 'info' : 'teal'
}

function statusMeta(status: DefenseStatus): { label: string; tone: BadgeTone; icon: IconName } {
  return status === 'realizada'
    ? { label: 'Realizada', tone: 'success', icon: 'check-circle' }
    : { label: 'Programada', tone: 'primary', icon: 'calendar-check' }
}

// ── Listas para programar ────────────────────────────────────

interface ReadyToSchedule {
  id: string
  code: string
  title: string
  student: string
  advisor: string
}

const seedReady: ReadyToSchedule[] = [
  {
    id: 'rs-0184',
    code: 'EXP-2026-0184',
    title: 'Optimización de consultas SQL en sistemas académicos de alta concurrencia',
    student: 'Jorge Luna Apaza',
    advisor: 'Dr. Raúl Ticona Flores',
  },
  {
    id: 'rs-0187',
    code: 'EXP-2026-0187',
    title: 'Plataforma de becas y bienestar estudiantil con firma digital',
    student: 'Noelia Quispe Huanca',
    advisor: 'Mg. Lucía Paredes Rojas',
  },
]
const readyToSchedule = ref<ReadyToSchedule[]>(backendEnabled ? [] : seedReady)
/** Tesis en evaluación del jurado: todavía no se pueden programar. */
const enJurado = ref(0)

const readyOptions = computed<SelectOption[]>(() =>
  readyToSchedule.value.map((r) => ({ value: r.id, label: `${r.code} · ${r.student}` })),
)

// ── Historial ────────────────────────────────────────────────

const seedHistory: TimelineItem[] = [
  {
    id: 'h1',
    title: 'Defensa realizada · EXP-2026-0171',
    description: 'Melisa Gutiérrez Pacho defendió y fue aprobada por el jurado.',
    date: inDays(-21, 14, 30),
    actor: 'Mg. José Alaniz Ramayo',
    actorRole: 'Coordinación',
    icon: 'award',
    tone: 'success',
  },
]
const history = ref<TimelineItem[]>(backendEnabled ? [] : seedHistory)

// ── Carga desde la API ───────────────────────────────────────

interface DefenseApi {
  id: string
  startsAt: string
  mode: DefenseMode
  place: string
  status: DefenseStatus
  thesis: { id: string; code: string; title: string }
  student: { name: string }
  jury: { name: string }[]
}

interface ScheduleItemApi {
  kind: 'reunion' | 'hito' | 'entrega' | 'sustentacion'
  title: string
  startsAt: string
}

const loading = ref(backendEnabled)
const loadError = ref('')
const isAdmin = computed(() => !backendEnabled || auth.user?.role === 'administrador')

const DAY = 86_400_000
/** Sin tildes ni mayúsculas, para comparar el título de un hito con el nombre de una etapa. */
const plain = (text: string) => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

async function loadAll() {
  if (!backendEnabled) return
  loading.value = true
  loadError.value = ''
  try {
    const [defenseList, theses, schedule] = await Promise.all([
      listarTodo<DefenseApi>('/defenses'),
      listarTodo<TesisApiCompleta>('/theses'),
      api
        .get<{ data: ScheduleItemApi[] }>('/schedule', {
          params: { from: new Date(Date.now() - 180 * DAY).toISOString(), to: new Date(Date.now() + 180 * DAY).toISOString() },
        })
        .then((r) => r.data.data),
    ])

    const advisorOf = new Map(theses.map((t) => [t.id, asesorDe(t)?.name ?? '—']))
    defenses.value = defenseList.map((d) => ({
      id: d.id,
      code: d.thesis.code,
      title: d.thesis.title,
      student: d.student.name,
      advisor: advisorOf.get(d.thesis.id) ?? '—',
      at: d.startsAt,
      place: d.place,
      mode: d.mode,
      jury: d.jury.map((j) => j.name),
      status: d.status,
    }))

    const scheduled = new Set(defenseList.map((d) => d.thesis.id))
    readyToSchedule.value = theses
      .filter((t) => t.status === 'sustentacion' && !scheduled.has(t.id))
      .map((t) => ({
        id: t.id,
        code: t.code,
        title: t.title,
        student: t.student.name,
        advisor: asesorDe(t)?.name ?? '—',
      }))

    const counts: Partial<Record<ThesisStatus, number>> = {}
    for (const t of theses) counts[t.status] = (counts[t.status] ?? 0) + 1
    funnelCounts.value = counts
    enJurado.value = counts.jurado ?? 0

    // Un hito del periodo corresponde a una etapa si su título menciona el nombre de la etapa.
    const dates: Partial<Record<ThesisStatus, string>> = {}
    for (const item of schedule.filter((i) => i.kind === 'hito')) {
      const stage = thesisFlow.find((status) => plain(item.title).includes(plain(thesisStatusMeta[status].label)))
      if (stage && !dates[stage]) dates[stage] = item.startsAt
    }
    milestoneDates.value = dates
    selectedStage.value = currentStageKey.value
  } catch (error) {
    loadError.value = apiErrorMessage(error, 'No se pudo cargar el cronograma.')
  } finally {
    loading.value = false
  }
}

const route = useRoute()
const router = useRouter()

// Si se llega con ?tesis=<id> (desde Tesis, el expediente o el panel) se abre el modal con ese expediente.
onMounted(async () => {
  await loadAll()
  const id = typeof route.query.tesis === 'string' ? route.query.tesis : ''
  if (!id) return
  if (isAdmin.value && readyToSchedule.value.some((r) => r.id === id)) {
    openModal()
    selectedReady.value = id
  } else if (isAdmin.value) {
    toast.warning('Esa tesis aún no se puede programar', {
      description: 'Debe estar en estado «Defensa» y tener el jurado completo.',
    })
  }
  router.replace({ query: { ...route.query, tesis: undefined } })
})

// ── Modal: programar defensa ────────────────────────────

const modalOpen = ref(false)
const selectedReady = ref<string | number | null>(null)
const date = ref('')
const time = ref('')
const mode = ref<DefenseMode>('presencial')
const place = ref('')
const note = ref('')

const modeOptions = [
  { value: 'presencial', label: 'Presencial', icon: 'map-pin' as IconName },
  { value: 'virtual', label: 'Virtual', icon: 'video' as IconName },
]

const selectedReadyDetails = computed<DescriptionItem[]>(() => {
  const target = readyToSchedule.value.find((r) => r.id === selectedReady.value)
  if (!target) return []
  return [
    { key: 'code', label: 'Expediente', value: target.code, icon: 'book-open' },
    { key: 'advisor', label: 'Asesor', value: target.advisor, icon: 'user-check' },
    { key: 'student', label: 'Estudiante', value: target.student, icon: 'graduation-cap' },
    { key: 'title', label: 'Tema', value: target.title, icon: 'file-text', full: true },
  ]
})

const canConfirm = computed(() => Boolean(selectedReady.value && date.value && time.value && place.value.trim()))

function openModal() {
  selectedReady.value = null
  date.value = ''
  time.value = ''
  mode.value = 'presencial'
  place.value = ''
  note.value = ''
  modalOpen.value = true
}

const saving = ref(false)

async function confirmSchedule() {
  if (!canConfirm.value || saving.value) return
  const target = readyToSchedule.value.find((r) => r.id === selectedReady.value)
  if (!target) return

  const at = new Date(`${date.value}T${time.value}`).toISOString()

  if (backendEnabled) {
    saving.value = true
    try {
      await api.post('/defenses', {
        thesisId: target.id,
        startsAt: at,
        mode: mode.value,
        place: place.value.trim(),
        ...(note.value.trim() ? { note: note.value.trim() } : {}),
      })
    } catch (error) {
      toast.error('No se pudo programar', { description: apiErrorMessage(error), icon: 'x-circle' })
      return
    } finally {
      saving.value = false
    }
    // El jurado, el estado y demás los define el backend: se vuelve a cargar.
    void loadAll()
  } else {
    defenses.value = [
    ...defenses.value,
    {
      id: `d-${target.id}`,
      code: target.code,
      title: target.title,
      student: target.student,
      advisor: target.advisor,
      at,
      place: place.value.trim(),
      mode: mode.value,
      jury: [],
      status: 'programada',
    },
    ]
    readyToSchedule.value = readyToSchedule.value.filter((r) => r.id !== target.id)
  }

  history.value = [
    {
      id: `h-${target.id}`,
      title: `Defensa programada · ${target.code}`,
      description: `${target.student} · ${formatDateTime(at)}`,
      date: new Date().toISOString(),
      actor: auth.user?.name ?? 'Coordinación',
      actorRole: 'Coordinación',
      icon: 'calendar-check',
      tone: 'primary',
    },
    ...history.value,
  ]

  modalOpen.value = false
  toast.success('Defensa programada', { description: `${target.code} · ${formatDateTime(at)}`, icon: 'calendar-check' })
}

const crumbs = computed<Crumb[]>(() => [
  { label: 'Panel', to: `/${auth.user?.role ?? 'administrador'}`, icon: 'layout-dashboard' },
  { label: 'Cronograma' },
])
</script>

<template>
  <div class="flex flex-col gap-6">
    <UiPageHeader
      title="Cronograma"
      description="Hitos del flujo de tesis y defensas programadas para el periodo."
      icon="calendar"
      :breadcrumbs="crumbs"
    >
      <template #meta>
        <UiBadge tone="primary" icon="calendar">Periodo {{ period }}</UiBadge>
      </template>

      <template #actions>
        <UiButton
          v-if="isAdmin"
          icon="calendar-check"
          :disabled="!readyToSchedule.length"
          @click="openModal"
        >
          Programar defensa
        </UiButton>
      </template>
    </UiPageHeader>

    <UiAlert v-if="loadError" tone="danger" title="No se pudo cargar">
      {{ loadError }}
    </UiAlert>

    <UiAlert
      v-else-if="isAdmin && !loading && !readyToSchedule.length"
      tone="info"
      icon="info"
      title="Todavía no hay tesis listas para programar"
    >
      Una defensa se programa cuando la tesis llegó al estado «Defensa»: tiene el jurado completo y los tres miembros
      aprobaron su informe final.
      <template v-if="enJurado">Ahora mismo hay {{ enJurado }} en evaluación del jurado.</template>
      <RouterLink to="/designaciones" class="ml-1 font-medium underline">Ir a designaciones</RouterLink>
    </UiAlert>

    <!-- ── Indicadores ──────────────────────────────────── -->
    <section class="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <UiStatCard
        label="Próxima defensa"
        :value="nextDefense ? formatRelative(nextDefense.at) : '—'"
        icon="calendar-check"
        tone="primary"
        :hint="nextDefense?.code"
      />
      <UiStatCard
        label="Defensas este mes"
        :value="thisMonthCount"
        icon="calendar"
        tone="accent"
      />
      <UiStatCard
        label="Etapa actual del periodo"
        :value="thesisStatusMeta[currentStageKey].label"
        icon="workflow"
        tone="violet"
      />
      <UiStatCard
        label="Listas para programar"
        :value="readyToSchedule.length"
        icon="clock"
        :tone="readyToSchedule.length ? 'warning' : 'neutral'"
      />
    </section>

    <!-- ── Hitos del periodo ────────────────────────────── -->
    <UiCard
      title="Hitos del periodo"
      description="Fecha límite de cada etapa del flujo de tesis en el periodo 2026-II."
      icon="workflow"
    >
      <UiStepper :steps="steps" :current="currentStageKey" clickable @select="onStepSelect" />

      <div class="mt-6 flex flex-col gap-3 rounded-xl border border-border bg-surface-2 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div class="flex items-start gap-3">
          <div :class="cn('grid size-10 shrink-0 place-items-center rounded-xl bg-surface-3')">
            <UiIcon :name="selectedStageMeta.icon" :size="18" class="text-text-muted" />
          </div>
          <div>
            <p class="text-[13.5px] font-semibold text-text">{{ selectedStageMeta.label }}</p>
            <p class="mt-0.5 text-[12.5px] text-text-muted">{{ selectedStageMeta.hint }}</p>
            <p class="mt-1.5 text-[11.5px] text-text-subtle">
              <template v-if="selectedStageDue">
                {{ selectedStageIsPast ? 'Venció' : 'Vence' }} el {{ formatDate(selectedStageDue) }}
                · {{ formatRelative(selectedStageDue) }}
              </template>
              <template v-else>Sin fecha definida para esta etapa.</template>
            </p>
          </div>
        </div>

        <div class="flex shrink-0 items-center gap-3 sm:flex-col sm:items-end">
          <UiBadge tone="outline" icon="book-open">{{ selectedStageCount }} expedientes</UiBadge>
          <router-link to="/tesis" class="text-[12.5px] font-medium text-accent hover:underline">
            Ver expedientes
          </router-link>
        </div>
      </div>
    </UiCard>

    <!-- ── Defensas ───────────────────────────────── -->
    <UiCard
      title="Defensas"
      description="Defensas programadas y realizadas en el periodo."
      icon="calendar-check"
    >
      <template #actions>
        <UiTabs v-model="scope" :items="scopeTabs" variant="segmented" size="sm" />
      </template>

      <div v-if="visibleDefenses.length" class="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <div
          v-for="defense in visibleDefenses"
          :key="defense.id"
          class="rounded-xl border border-border bg-surface-2 p-3.5 transition-colors hover:border-border-strong"
        >
          <div class="flex items-start justify-between gap-2">
            <span class="font-mono text-[11px] font-semibold text-text-muted">{{ defense.code }}</span>
            <div class="flex items-center gap-1.5">
              <UiBadge :tone="modeTone(defense.mode)" size="sm">
                {{ defense.mode === 'virtual' ? 'Virtual' : 'Presencial' }}
              </UiBadge>
              <UiBadge :tone="statusMeta(defense.status).tone" :icon="statusMeta(defense.status).icon" size="sm" />
            </div>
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
            <div v-if="defense.jury.length" class="flex items-center -space-x-1.5">
              <UiTooltip v-for="member in defense.jury" :key="member" :content="member">
                <UiAvatar :name="member" size="xs" ring />
              </UiTooltip>
            </div>
            <span v-else class="text-[11px] text-text-subtle">Jurado por confirmar</span>

            <UiButton variant="link" size="xs" @click="toast.info(defense.status === 'realizada' ? 'Acta' : 'Reprogramación', { description: 'Se habilitará al conectar el backend.', icon: 'info' })">
              {{ defense.status === 'realizada' ? 'Ver acta' : 'Reprogramar' }}
            </UiButton>
          </div>
        </div>
      </div>

      <UiEmptyState
        v-else
        icon="calendar"
        title="Nada por aquí"
        description="No hay defensas en este alcance."
      />
    </UiCard>

    <!-- ── Historial ────────────────────────────────────── -->
    <UiCard title="Últimos movimientos" icon="history">
      <UiTimeline v-if="history.length" :items="history" relative compact />
      <UiEmptyState
        v-else
        icon="history"
        title="Sin movimientos todavía"
        description="Las defensas que programes aparecerán aquí."
      />
    </UiCard>

    <!-- ── Modal: programar defensa ─────────────────── -->
    <UiModal
      v-model:open="modalOpen"
      title="Programar defensa"
      description="Define fecha, hora y modalidad para el expediente elegido."
      icon="calendar-check"
      size="lg"
    >
      <div class="flex flex-col gap-5">
        <UiSelect
          v-model="selectedReady"
          label="Expediente"
          required
          :options="readyOptions"
          placeholder="Selecciona un expediente"
        />

        <UiDescriptionList v-if="selectedReady" :items="selectedReadyDetails" :columns="2" />

        <div class="grid gap-4 sm:grid-cols-2">
          <UiInput v-model="date" type="date" label="Fecha" required />
          <UiInput v-model="time" type="time" label="Hora" required />
        </div>

        <UiRadioGroup v-model="mode" label="Modalidad" :options="modeOptions" variant="cards" :columns="2" />

        <UiInput
          v-model="place"
          :label="mode === 'virtual' ? 'Enlace de la reunión' : 'Lugar'"
          :icon="mode === 'virtual' ? 'video' : 'map-pin'"
          :placeholder="mode === 'virtual' ? 'https://…' : 'Auditorio, sala o ambiente'"
          required
        />

        <UiTextarea v-model="note" label="Nota para el jurado (opcional)" :rows="3" />
      </div>

      <template #footer>
        <UiButton variant="ghost" @click="modalOpen = false">Cancelar</UiButton>
        <UiButton icon="check" :loading="saving" :disabled="!canConfirm" @click="confirmSchedule">
          Programar
        </UiButton>
      </template>
    </UiModal>
  </div>
</template>
