<script setup lang="ts">
import { computed, ref } from 'vue'
import { useAuthStore } from '@/stores/auth'
import {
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

const milestoneDates: Record<ThesisStatus, string> = {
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

const funnelCounts: Partial<Record<ThesisStatus, number>> = {
  propuesta: 8,
  tema_aprobado: 6,
  en_desarrollo: 14,
  en_revision: 11,
  jurado: 5,
  sustentacion: 2,
  aprobada: 19,
}

const now = new Date()

const currentStageKey = computed<ThesisStatus>(() => {
  const next = thesisFlow.find((status) => new Date(milestoneDates[status]) >= now)
  return next ?? thesisFlow[thesisFlow.length - 1]
})

const steps = computed<Step[]>(() =>
  thesisFlow.map((status) => ({
    key: status,
    label: thesisStatusMeta[status].label,
    description: formatDate(milestoneDates[status]),
    icon: thesisStatusMeta[status].icon,
  })),
)

const selectedStage = ref<ThesisStatus>(currentStageKey.value)

function onStepSelect(step: Step) {
  selectedStage.value = step.key as ThesisStatus
}

const selectedStageMeta = computed(() => thesisStatusMeta[selectedStage.value])
const selectedStageCount = computed(() => funnelCounts[selectedStage.value] ?? 0)
const selectedStageDue = computed(() => milestoneDates[selectedStage.value])
const selectedStageIsPast = computed(() => new Date(selectedStageDue.value) < now)

// ── Sustentaciones programadas ───────────────────────────────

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

const defenses = ref<Defense[]>([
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
])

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

const readyToSchedule = ref<ReadyToSchedule[]>([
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
])

const readyOptions = computed<SelectOption[]>(() =>
  readyToSchedule.value.map((r) => ({ value: r.id, label: `${r.code} · ${r.student}` })),
)

// ── Historial ────────────────────────────────────────────────

const history = ref<TimelineItem[]>([
  {
    id: 'h1',
    title: 'Sustentación realizada · EXP-2026-0171',
    description: 'Melisa Gutiérrez Pacho sustentó y fue aprobada por el jurado.',
    date: inDays(-21, 14, 30),
    actor: 'Mg. José Alaniz Ramayo',
    actorRole: 'Coordinación',
    icon: 'award',
    tone: 'success',
  },
])

// ── Modal: programar sustentación ────────────────────────────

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

function confirmSchedule() {
  if (!canConfirm.value) return
  const target = readyToSchedule.value.find((r) => r.id === selectedReady.value)
  if (!target) return

  const at = new Date(`${date.value}T${time.value}`).toISOString()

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

  history.value = [
    {
      id: `h-${target.id}`,
      title: `Sustentación programada · ${target.code}`,
      description: `${target.student} · ${formatDateTime(at)}`,
      date: new Date().toISOString(),
      actor: 'Mg. José Alaniz Ramayo',
      actorRole: 'Coordinación',
      icon: 'calendar-check',
      tone: 'primary',
    },
    ...history.value,
  ]

  modalOpen.value = false
  toast.success('Sustentación programada', { description: `${target.code} · ${formatDateTime(at)}`, icon: 'calendar-check' })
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
      description="Hitos del flujo de tesis y sustentaciones programadas para el periodo."
      icon="calendar"
      :breadcrumbs="crumbs"
    >
      <template #meta>
        <UiBadge tone="primary" icon="calendar">Periodo {{ period }}</UiBadge>
      </template>

      <template #actions>
        <UiButton
          icon="calendar-check"
          :disabled="!readyToSchedule.length"
          @click="openModal"
        >
          Programar sustentación
        </UiButton>
      </template>
    </UiPageHeader>

    <!-- ── Indicadores ──────────────────────────────────── -->
    <section class="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <UiStatCard
        label="Próxima sustentación"
        :value="nextDefense ? formatRelative(nextDefense.at) : '—'"
        icon="calendar-check"
        tone="primary"
        :hint="nextDefense?.code"
      />
      <UiStatCard
        label="Sustentaciones este mes"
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
              {{ selectedStageIsPast ? 'Venció' : 'Vence' }} el {{ formatDate(selectedStageDue) }}
              · {{ formatRelative(selectedStageDue) }}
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

    <!-- ── Sustentaciones ───────────────────────────────── -->
    <UiCard
      title="Sustentaciones"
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
        description="No hay sustentaciones en este alcance."
      />
    </UiCard>

    <!-- ── Historial ────────────────────────────────────── -->
    <UiCard title="Últimos movimientos" icon="history">
      <UiTimeline v-if="history.length" :items="history" relative compact />
      <UiEmptyState
        v-else
        icon="history"
        title="Sin movimientos todavía"
        description="Las sustentaciones que programes aparecerán aquí."
      />
    </UiCard>

    <!-- ── Modal: programar sustentación ─────────────────── -->
    <UiModal
      v-model:open="modalOpen"
      title="Programar sustentación"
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
        <UiButton icon="check" :disabled="!canConfirm" @click="confirmSchedule">
          Programar
        </UiButton>
      </template>
    </UiModal>
  </div>
</template>
