<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useAuthStore } from '@/stores/auth'
import { api, apiErrorMessage, listarTodo } from '@/lib/api'
import { backendEnabled } from '@/lib/config'
import { asesorDe, avanceDe, type AsesorCargaApi, type TesisApiCompleta } from '@/lib/tesis-api'
import {
  UiAlert,
  UiBadge,
  UiButton,
  UiCard,
  UiDescriptionList,
  UiEmptyState,
  UiModal,
  UiPageHeader,
  UiSelect,
  UiStatCard,
  UiTable,
  UiTabs,
  UiTimeline,
  formatDateTime,
  formatRelative,
  useToast,
  type Crumb,
  type DescriptionItem,
  type IconName,
  type SelectOption,
  type TabItem,
  type TableColumn,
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

// ── Carga de asesores ──────────────────────────────────────

interface Advisor {
  id: string
  name: string
  area: string
  load: number
  capacity: number
}

const seedAdvisors: Omit<Advisor, 'id'>[] = [
  { name: 'Dr. Raúl Ticona Flores', area: 'Redes e infraestructura', load: 8, capacity: 8 },
  { name: 'Dr. Edwin Quispe Mamani', area: 'Ingeniería de software', load: 7, capacity: 8 },
  { name: 'Dr. Hernán Cáceres Loayza', area: 'Sistemas inteligentes', load: 6, capacity: 8 },
  { name: 'Mg. Carla Meneses Villar', area: 'Ciencia de datos', load: 5, capacity: 8 },
  { name: 'Mg. Sofía Ninaja Apaza', area: 'Gestión de TI', load: 4, capacity: 8 },
  { name: 'Mg. Lucía Paredes Rojas', area: 'Ciberseguridad', load: 3, capacity: 8 },
]

// En modo demostración el nombre hace de identificador.
const advisors = ref<Advisor[]>(backendEnabled ? [] : seedAdvisors.map((a) => ({ ...a, id: a.name })))
/** Docentes y jurados activos entre los que se elige el jurado. */
const jurors = ref<{ id: string; name: string }[]>(
  backendEnabled ? [] : advisors.value.map((a) => ({ id: a.id, name: a.name })),
)
const capacity = ref(8)

const withoutQuota = computed(() => advisors.value.filter((a) => a.load >= a.capacity).length)

// ── Bandeja: propuestas sin asesor ──────────────────────────

interface PendingAdvisor {
  id: string
  code: string
  title: string
  student: string
  studentCode: string
  line: string
  registeredAt: string
}

const seedPendingAdvisors: PendingAdvisor[] = [
  {
    id: 'pa-0203',
    code: 'EXP-2026-0203',
    title: 'Visión por computadora para el conteo automático de aforo en bibliotecas',
    student: 'Óscar Benavides Calla',
    studentCode: '2019-45311',
    line: 'Sistemas inteligentes',
    registeredAt: inDays(-4, 10, 20),
  },
  {
    id: 'pa-0205',
    code: 'EXP-2026-0205',
    title: 'Sistema de recomendación de cursos electivos basado en filtrado colaborativo',
    student: 'Estefanía Huanca Condori',
    studentCode: '2020-46702',
    line: 'Sistemas inteligentes',
    registeredAt: inDays(-2, 9, 15),
  },
  {
    id: 'pa-0206',
    code: 'EXP-2026-0206',
    title: 'Automatización de pruebas de regresión para aplicaciones web institucionales',
    student: 'Juan Pablo Ramos Choque',
    studentCode: '2019-45815',
    line: 'Ingeniería de software',
    registeredAt: inDays(-1, 16, 40),
  },
  {
    id: 'pa-0207',
    code: 'EXP-2026-0207',
    title: 'Análisis de sentimientos en redes sociales sobre servicios universitarios',
    student: 'Yesenia Apaza Coila',
    studentCode: '2020-46890',
    line: 'Ciencia de datos',
    registeredAt: inDays(0, 8, 30),
  },
]
const pendingAdvisors = ref<PendingAdvisor[]>(backendEnabled ? [] : seedPendingAdvisors)

// ── Bandeja: expedientes sin jurado ──────────────────────────

interface PendingJury {
  id: string
  code: string
  title: string
  student: string
  advisor: string
  /** Quien asesora la tesis no puede ser parte de su jurado. */
  advisorId: string
  progress: number
  since: string
}

const seedPendingJury: PendingJury[] = [
  {
    id: 'pj-0185',
    code: 'EXP-2026-0185',
    title: 'Pipeline de integración continua con contenedores para laboratorios de desarrollo',
    student: 'Fiorella Núñez Tapia',
    advisor: 'Dr. Edwin Quispe Mamani',
    advisorId: 'Dr. Edwin Quispe Mamani',
    progress: 94,
    since: inDays(-3, 12),
  },
  {
    id: 'pj-0191',
    code: 'EXP-2026-0191',
    title: 'Modelo predictivo de deserción universitaria mediante aprendizaje supervisado',
    student: 'Diego Mamani Peralta',
    advisor: 'Mg. Carla Meneses Villar',
    advisorId: 'Mg. Carla Meneses Villar',
    progress: 88,
    since: inDays(-1, 11, 5),
  },
  {
    id: 'pj-0179',
    code: 'EXP-2026-0179',
    title: 'Automatización del proceso de constancias académicas mediante RPA y firma electrónica',
    student: 'Camila Abarca Ruelas',
    advisor: 'Mg. Sofía Ninaja Apaza',
    advisorId: 'Mg. Sofía Ninaja Apaza',
    progress: 90,
    since: inDays(0, 9, 10),
  },
]
const pendingJury = ref<PendingJury[]>(backendEnabled ? [] : seedPendingJury)

// ── Carga desde la API ─────────────────────────────────────

const loading = ref(backendEnabled)
const loadError = ref('')

const CERRADAS = ['aprobada', 'desaprobada', 'archivada']

async function loadAll() {
  if (!backendEnabled) return
  loading.value = true
  loadError.value = ''
  try {
    const [load, sinAsesor, sinJurado, users] = await Promise.all([
      api.get<{ capacity: number; data: AsesorCargaApi[] }>('/advisors/load').then((r) => r.data),
      listarTodo<TesisApiCompleta>('/theses', { withoutAdvisor: true }),
      listarTodo<TesisApiCompleta>('/theses', { withoutJury: true, status: 'en_revision' }),
      api
        .get<{ id: string; name: string; active: boolean }[]>('/users', { params: { role: 'docente,jurado' } })
        .then((r) => r.data),
    ])
    capacity.value = load.capacity
    advisors.value = load.data.map((a) => ({
      id: a.id,
      name: a.name,
      area: a.area ?? '—',
      load: a.load,
      capacity: a.capacity,
    }))
    jurors.value = users.filter((u) => u.active).map((u) => ({ id: u.id, name: u.name }))
    pendingAdvisors.value = sinAsesor
      .filter((t) => !CERRADAS.includes(t.status))
      .map((t) => ({
        id: t.id,
        code: t.code,
        title: t.title,
        student: t.student.name,
        studentCode: t.student.studentCode ?? '—',
        line: t.line,
        registeredAt: t.createdAt,
      }))
    pendingJury.value = sinJurado.map((t) => ({
      id: t.id,
      code: t.code,
      title: t.title,
      student: t.student.name,
      advisor: asesorDe(t)?.name ?? 'Sin asesor',
      advisorId: asesorDe(t)?.id ?? '',
      progress: avanceDe(t.status),
      since: t.updatedAt,
    }))
  } catch (error) {
    loadError.value = apiErrorMessage(error, 'No se pudieron cargar las designaciones.')
  } finally {
    loading.value = false
  }
}

onMounted(loadAll)

const actor = computed(() => auth.user?.name ?? 'Coordinación')

// ── Alcance ────────────────────────────────────────────────

type Scope = 'asesores' | 'jurados'
const scope = ref<Scope>('asesores')

const tabs = computed<TabItem[]>(() => [
  { value: 'asesores', label: 'Asesores', icon: 'user-check', count: pendingAdvisors.value.length },
  { value: 'jurados', label: 'Jurados', icon: 'scale', count: pendingJury.value.length },
])

const sessionCount = ref(0)

const stats = computed(() => [
  {
    label: 'Propuestas sin asesor',
    value: pendingAdvisors.value.length,
    icon: 'user-plus' as IconName,
    tone: pendingAdvisors.value.length ? 'warning' as const : 'neutral' as const,
  },
  {
    label: 'Expedientes sin jurado',
    value: pendingJury.value.length,
    icon: 'scale' as IconName,
    tone: pendingJury.value.length ? 'warning' as const : 'neutral' as const,
  },
  {
    label: 'Docentes sin cupo',
    value: withoutQuota.value,
    icon: 'user-check' as IconName,
    tone: withoutQuota.value ? 'danger' as const : 'neutral' as const,
    hint: `Tope de ${capacity.value} tesis por docente`,
  },
  {
    label: 'Designaciones de hoy',
    value: sessionCount.value,
    icon: 'check-circle' as IconName,
    tone: 'success' as const,
  },
])

// ── Historial ──────────────────────────────────────────────

const seedHistory: TimelineItem[] = [
  {
    id: 'h1',
    title: 'Jurado designado · EXP-2026-0176',
    description: 'Dr. Quispe (presidente), Dr. Cáceres (secretario), Mg. Meneses (vocal).',
    date: inDays(-3, 18, 30),
    actor: 'Mg. José Alaniz Ramayo',
    actorRole: 'Coordinación',
    icon: 'scale',
    tone: 'primary',
  },
  {
    id: 'h2',
    title: 'Asesor asignado · EXP-2026-0202',
    description: 'Mg. Sofía Ninaja Apaza queda a cargo de la propuesta.',
    date: inDays(-8, 16, 10),
    actor: 'Mg. José Alaniz Ramayo',
    actorRole: 'Coordinación',
    icon: 'user-check',
    tone: 'accent',
  },
]
const history = ref<TimelineItem[]>(backendEnabled ? [] : seedHistory)

// ── Modal: asignar asesor ────────────────────────────────────

const advisorModalOpen = ref(false)
const advisorTarget = ref<PendingAdvisor | null>(null)
const selectedAdvisor = ref<string | number | null>(null)

const advisorOptions = computed<SelectOption[]>(() =>
  advisors.value.map((a) => ({
    value: a.id,
    label: `${a.name} · ${a.load}/${a.capacity}${a.load >= a.capacity ? ' (sin cupo)' : ''}`,
  })),
)

const selectedAdvisorFull = computed(() => {
  const found = advisors.value.find((a) => a.id === selectedAdvisor.value)
  return found ? found.load >= found.capacity : false
})

const advisorTargetDetails = computed<DescriptionItem[]>(() => {
  if (!advisorTarget.value) return []
  return [
    { key: 'code', label: 'Expediente', value: advisorTarget.value.code, icon: 'book-open' },
    { key: 'line', label: 'Línea', value: advisorTarget.value.line, icon: 'tag' },
    { key: 'student', label: 'Estudiante', value: advisorTarget.value.student, icon: 'graduation-cap' },
    { key: 'title', label: 'Tema', value: advisorTarget.value.title, icon: 'file-text', full: true },
  ]
})

function openAdvisorModal(row: PendingAdvisor) {
  advisorTarget.value = row
  selectedAdvisor.value = null
  advisorModalOpen.value = true
}

const saving = ref(false)

async function confirmAdvisor() {
  if (!advisorTarget.value || !selectedAdvisor.value || saving.value) return
  const target = advisorTarget.value
  const advisor = advisors.value.find((a) => a.id === selectedAdvisor.value)
  if (!advisor) return

  if (backendEnabled) {
    saving.value = true
    try {
      await api.put(`/theses/${target.id}/tutors/${advisor.id}`, { role: 'asesor' })
    } catch (error) {
      toast.error('No se pudo asignar el asesor', { description: apiErrorMessage(error), icon: 'x-circle' })
      return
    } finally {
      saving.value = false
    }
  }

  advisor.load += 1
  pendingAdvisors.value = pendingAdvisors.value.filter((row) => row.id !== target.id)

  history.value = [
    {
      id: `h-${target.id}`,
      title: `Asesor asignado · ${target.code}`,
      description: `${advisor.name} queda a cargo de «${target.title}».`,
      date: new Date().toISOString(),
      actor: actor.value,
      actorRole: 'Coordinación',
      icon: 'user-check',
      tone: 'accent',
    },
    ...history.value,
  ]

  sessionCount.value += 1
  advisorModalOpen.value = false
  toast.success('Asesor asignado', { description: `${target.code} · ${advisor.name}`, icon: 'user-check' })
}

// ── Modal: designar jurado ───────────────────────────────────

const juryModalOpen = ref(false)
const juryTarget = ref<PendingJury | null>(null)
const president = ref<string | number | null>(null)
const secretary = ref<string | number | null>(null)
const vocal = ref<string | number | null>(null)

const juryOptions = computed<SelectOption[]>(() =>
  jurors.value
    .filter((a) => a.id !== juryTarget.value?.advisorId)
    .map((a) => ({ value: a.id, label: a.name })),
)

const jurorName = (id: string | number | null) => jurors.value.find((j) => j.id === id)?.name ?? String(id)

const juryTargetDetails = computed<DescriptionItem[]>(() => {
  if (!juryTarget.value) return []
  return [
    { key: 'code', label: 'Expediente', value: juryTarget.value.code, icon: 'book-open' },
    { key: 'advisor', label: 'Asesor', value: juryTarget.value.advisor, icon: 'user-check' },
    { key: 'student', label: 'Estudiante', value: juryTarget.value.student, icon: 'graduation-cap' },
    { key: 'title', label: 'Tema', value: juryTarget.value.title, icon: 'file-text', full: true },
  ]
})

const juryMembers = computed(() => [president.value, secretary.value, vocal.value])

const hasDuplicateJury = computed(() => {
  const chosen = juryMembers.value.filter((m): m is string => Boolean(m))
  return new Set(chosen).size !== chosen.length
})

const juryComplete = computed(() => juryMembers.value.every((m) => Boolean(m)))

function openJuryModal(row: PendingJury) {
  juryTarget.value = row
  president.value = null
  secretary.value = null
  vocal.value = null
  juryModalOpen.value = true
}

async function confirmJury() {
  if (!juryTarget.value || !juryComplete.value || hasDuplicateJury.value || saving.value) return
  const target = juryTarget.value

  if (backendEnabled) {
    saving.value = true
    try {
      await api.put(`/theses/${target.id}/jury`, {
        presidentId: president.value,
        secretaryId: secretary.value,
        vocalId: vocal.value,
      })
    } catch (error) {
      toast.error('No se pudo designar el jurado', { description: apiErrorMessage(error), icon: 'x-circle' })
      return
    } finally {
      saving.value = false
    }
  }

  pendingJury.value = pendingJury.value.filter((row) => row.id !== target.id)

  history.value = [
    {
      id: `h-${target.id}`,
      title: `Jurado designado · ${target.code}`,
      description: `${jurorName(president.value)} (presidente), ${jurorName(secretary.value)} (secretario), ${jurorName(vocal.value)} (vocal).`,
      date: new Date().toISOString(),
      actor: actor.value,
      actorRole: 'Coordinación',
      icon: 'scale',
      tone: 'primary',
    },
    ...history.value,
  ]

  sessionCount.value += 1
  juryModalOpen.value = false
  toast.success('Jurado designado', { description: target.code, icon: 'scale' })
}

// ── Tablas ────────────────────────────────────────────────

const advisorColumns: TableColumn[] = [
  { key: 'code', label: 'Expediente', width: '10rem' },
  { key: 'title', label: 'Tema' },
  { key: 'student', label: 'Estudiante', width: '13rem', hideOnMobile: true },
  { key: 'registeredAt', label: 'Registrada', width: '8rem', align: 'right' },
  { key: 'actions', label: '', width: '7.5rem', align: 'right' },
]

const juryColumns: TableColumn[] = [
  { key: 'code', label: 'Expediente', width: '10rem' },
  { key: 'title', label: 'Tema' },
  { key: 'advisor', label: 'Asesor', width: '12rem', hideOnMobile: true },
  { key: 'progress', label: 'Avance', width: '6rem', align: 'right' },
  { key: 'actions', label: '', width: '7.5rem', align: 'right' },
]

const crumbs = computed<Crumb[]>(() => [
  { label: 'Panel', to: `/${auth.user?.role ?? 'administrador'}`, icon: 'layout-dashboard' },
  { label: 'Designaciones' },
])
</script>

<template>
  <div class="flex flex-col gap-6">
    <UiPageHeader
      title="Designaciones"
      description="Asigna asesores a propuestas nuevas y designa jurados para los expedientes listos."
      icon="scale"
      :breadcrumbs="crumbs"
    >
      <template #meta>
        <UiBadge tone="primary" icon="calendar">Periodo {{ period }}</UiBadge>
      </template>
    </UiPageHeader>

    <UiAlert v-if="loadError" tone="danger" title="No se pudo cargar">
      {{ loadError }}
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
        :hint="stat.hint"
      />
    </section>

    <!-- ── Alcance ──────────────────────────────────────── -->
    <UiTabs v-model="scope" :items="tabs" variant="pills" size="sm" />

    <!-- ── Bandeja: asesores ────────────────────────────── -->
    <UiCard
      v-if="scope === 'asesores'"
      title="Propuestas sin asesor"
      description="Asigna un docente responsable antes del dictamen del tema."
      icon="user-plus"
      padding="none"
      flush-header
    >
      <UiTable
        :columns="advisorColumns"
        :rows="pendingAdvisors"
        :loading="loading"
        fixed
        min-width="54rem"
        class="rounded-none! border-x-0! border-b-0! shadow-none!"
        empty-title="No hay propuestas pendientes"
        empty-description="Todas las propuestas del periodo tienen un asesor asignado."
        empty-icon="check-circle"
      >
        <template #cell-code="{ row }">
          <span class="font-mono text-[11.5px] font-semibold text-text">{{ row.code }}</span>
        </template>

        <template #cell-title="{ row }">
          <p class="line-clamp-2 text-[13px] leading-snug font-medium text-text">{{ row.title }}</p>
          <p class="mt-1 text-[11.5px] text-text-subtle">{{ row.line }}</p>
        </template>

        <template #cell-student="{ row }">
          <span class="text-[12.5px] text-text-muted">{{ row.student }}</span>
        </template>

        <template #cell-registeredAt="{ row }">
          <span class="text-[12px] text-text-muted" :title="formatDateTime(row.registeredAt)">
            {{ formatRelative(row.registeredAt) }}
          </span>
        </template>

        <template #cell-actions="{ row }">
          <div class="flex justify-end">
            <UiButton size="xs" variant="secondary" icon="user-check" @click="openAdvisorModal(row)">
              Asignar
            </UiButton>
          </div>
        </template>
      </UiTable>
    </UiCard>

    <!-- ── Bandeja: jurados ─────────────────────────────── -->
    <UiCard
      v-else
      title="Expedientes sin jurado"
      description="Informes listos para evaluación; designa presidente, secretario y vocal."
      icon="scale"
      padding="none"
      flush-header
    >
      <UiTable
        :columns="juryColumns"
        :rows="pendingJury"
        :loading="loading"
        fixed
        min-width="60rem"
        class="rounded-none! border-x-0! border-b-0! shadow-none!"
        empty-title="No hay expedientes pendientes"
        empty-description="Todos los informes en revisión ya tienen jurado designado."
        empty-icon="check-circle"
      >
        <template #cell-code="{ row }">
          <span class="font-mono text-[11.5px] font-semibold text-text">{{ row.code }}</span>
        </template>

        <template #cell-title="{ row }">
          <p class="line-clamp-2 text-[13px] leading-snug font-medium text-text">{{ row.title }}</p>
          <p class="mt-1 text-[11.5px] text-text-subtle">{{ row.student }}</p>
        </template>

        <template #cell-advisor="{ row }">
          <span class="text-[12.5px] text-text-muted">{{ row.advisor }}</span>
        </template>

        <template #cell-progress="{ row }">
          <span class="text-[12.5px] tabular-nums text-text-muted">{{ row.progress }}%</span>
        </template>

        <template #cell-actions="{ row }">
          <div class="flex justify-end">
            <UiButton size="xs" variant="secondary" icon="scale" @click="openJuryModal(row)">
              Designar
            </UiButton>
          </div>
        </template>
      </UiTable>
    </UiCard>

    <!-- ── Historial ────────────────────────────────────── -->
    <UiCard title="Designaciones recientes" icon="history">
      <UiTimeline v-if="history.length" :items="history" relative compact />
      <UiEmptyState
        v-else
        icon="history"
        title="Sin movimientos todavía"
        description="Las asignaciones que realices aparecerán aquí."
      />
    </UiCard>

    <!-- ── Modal: asignar asesor ────────────────────────── -->
    <UiModal
      v-model:open="advisorModalOpen"
      title="Asignar asesor"
      description="El docente quedará como responsable del seguimiento de esta propuesta."
      icon="user-plus"
      size="md"
    >
      <div v-if="advisorTarget" class="flex flex-col gap-5">
        <UiDescriptionList :items="advisorTargetDetails" :columns="2" />

        <UiSelect
          v-model="selectedAdvisor"
          label="Asesor"
          required
          :options="advisorOptions"
          placeholder="Selecciona un docente"
        />

        <UiAlert v-if="selectedAdvisorFull" tone="warning" icon="alert-triangle" title="Docente sin cupo disponible">
          Ya tiene {{ capacity }} tesis a cargo. Puedes continuar si es una excepción autorizada.
        </UiAlert>
      </div>

      <template #footer>
        <UiButton variant="ghost" @click="advisorModalOpen = false">Cancelar</UiButton>
        <UiButton icon="check" :loading="saving" :disabled="!selectedAdvisor" @click="confirmAdvisor">
          Confirmar asignación
        </UiButton>
      </template>
    </UiModal>

    <!-- ── Modal: designar jurado ───────────────────────── -->
    <UiModal
      v-model:open="juryModalOpen"
      title="Designar jurado"
      description="Elige tres docentes distintos del asesor para evaluar el informe final."
      icon="scale"
      size="lg"
    >
      <div v-if="juryTarget" class="flex flex-col gap-5">
        <UiDescriptionList :items="juryTargetDetails" :columns="2" />

        <div class="grid gap-4 sm:grid-cols-3">
          <UiSelect v-model="president" label="Presidente" required :options="juryOptions" placeholder="Selecciona" />
          <UiSelect v-model="secretary" label="Secretario" required :options="juryOptions" placeholder="Selecciona" />
          <UiSelect v-model="vocal" label="Vocal" required :options="juryOptions" placeholder="Selecciona" />
        </div>

        <UiAlert v-if="hasDuplicateJury" tone="danger" icon="alert-triangle" title="Hay un docente repetido">
          Cada miembro del jurado debe ser distinto.
        </UiAlert>
      </div>

      <template #footer>
        <UiButton variant="ghost" @click="juryModalOpen = false">Cancelar</UiButton>
        <UiButton
          icon="check"
          :loading="saving"
          :disabled="!juryComplete || hasDuplicateJury"
          @click="confirmJury"
        >
          Confirmar designación
        </UiButton>
      </template>
    </UiModal>
  </div>
</template>
