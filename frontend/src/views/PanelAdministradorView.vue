<script setup lang="ts">
import { computed, ref } from 'vue'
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

const stats: StatTile[] = [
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
    label: 'Sustentaciones del mes',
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

// ── Embudo del periodo ─────────────────────────────────────

const funnelCounts: Partial<Record<ThesisStatus, number>> = {
  propuesta: 8,
  tema_aprobado: 6,
  en_desarrollo: 14,
  en_revision: 11,
  jurado: 5,
  sustentacion: 2,
  aprobada: 19,
}

const funnel = computed(() =>
  thesisFlow.map((status) => ({
    status,
    count: funnelCounts[status] ?? 0,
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

// ── Sustentaciones por mes (últimos seis) ──────────────────

const monthName = new Intl.DateTimeFormat('es-PE', { month: 'short' })
const defensesPerMonth = computed<ChartDatum[]>(() =>
  [3, 4, 2, 5, 6, 7].map((value, i) => {
    const date = new Date()
    date.setDate(1)
    date.setMonth(date.getMonth() - (5 - i))
    const label = monthName.format(date).replace('.', '')
    return {
      key: `${date.getFullYear()}-${date.getMonth()}`,
      label: label.charAt(0).toUpperCase() + label.slice(1),
      value,
      hint: i === 5 ? 'Mes en curso' : undefined,
    }
  }),
)

// ── Dictámenes del jurado en el periodo ────────────────────

const verdicts: ChartDatum[] = [
  { key: 'aprobado', label: 'Aprobados', value: 14, color: 'good', icon: 'check-circle' },
  { key: 'observado', label: 'Observados', value: 6, color: 'warning', icon: 'alert-triangle' },
  { key: 'desaprobado', label: 'Desaprobados', value: 1, color: 'critical', icon: 'x-circle' },
]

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

const pending: PendingItem[] = [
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

const count = (kind: PendingKind) => pending.filter((item) => item.kind === kind).length

const tabs: TabItem[] = [
  { value: 'dictamen', label: 'Por dictaminar', icon: 'clipboard-list', count: count('dictamen') },
  { value: 'revision', label: 'Informes por revisar', icon: 'eye', count: count('revision') },
  { value: 'jurado', label: 'Jurado por designar', icon: 'scale', count: count('jurado') },
  {
    value: 'programar',
    label: 'Por programar',
    icon: 'calendar-check',
    count: count('programar'),
  },
]

const tab = ref<PendingKind>('dictamen')

const visible = computed(() => pending.filter((item) => item.kind === tab.value))

const overdue = computed(() => pending.filter((item) => daysTo(item.dueAt) < 0))

const columns: TableColumn[] = [
  { key: 'code', label: 'Expediente', width: '11rem' },
  { key: 'title', label: 'Tema' },
  { key: 'student', label: 'Estudiante', width: '14rem', hideOnMobile: true },
  { key: 'dueAt', label: 'Plazo', width: '9rem', align: 'right' },
]

const rowMenu: DropdownItem[] = [
  { label: 'Abrir expediente', icon: 'external-link' },
  { label: 'Emitir dictamen', icon: 'file-check' },
  { label: 'Registrar observación', icon: 'message-square' },
  { divider: true },
  { label: 'Devolver al estudiante', icon: 'arrow-left', danger: true },
]

// ── Próximas sustentaciones ────────────────────────────────

const defenses = [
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

// ── Carga de asesores ──────────────────────────────────────

const advisorLoad = [
  { name: 'Dr. Raúl Ticona Flores', load: 8, capacity: 8 },
  { name: 'Dr. Edwin Quispe Mamani', load: 7, capacity: 8 },
  { name: 'Dr. Hernán Cáceres Loayza', load: 6, capacity: 8 },
  { name: 'Mg. Carla Meneses Villar', load: 5, capacity: 8 },
  { name: 'Mg. Sofía Ninaja Apaza', load: 4, capacity: 8 },
  { name: 'Mg. Lucía Paredes Rojas', load: 3, capacity: 8 },
]

const withoutQuota = computed(
  () => advisorLoad.filter((advisor) => advisor.load >= advisor.capacity).length,
)

function loadTone(pct: number) {
  if (pct >= 100) return 'danger' as const
  if (pct >= 85) return 'warning' as const
  return 'accent' as const
}

// ── Actividad reciente ─────────────────────────────────────

const activity: TimelineItem[] = [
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

const exportMenu: DropdownItem[] = [
  { header: 'Descargar' },
  { label: 'Resumen del periodo (PDF)', icon: 'file-text' },
  { label: 'Expedientes activos (XLSX)', icon: 'bar-chart' },
  { label: 'Cronograma de sustentaciones', icon: 'calendar' },
]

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
          Actualizado {{ formatRelative(new Date()) }}
        </UiBadge>
      </template>

      <template #actions>
        <UiTooltip content="Recargar indicadores">
          <UiIconButton
            icon="refresh-cw"
            label="Recargar"
            variant="secondary"
            @click="notImplemented('Recarga de indicadores')"
          />
        </UiTooltip>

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
        <UiButton variant="link" size="sm" @click="notImplemented('Reporte por etapa')">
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
        <UiBadge tone="danger" icon="alert-circle">{{ overdue.length }} vencidos</UiBadge>
      </template>

      <div class="px-5 pt-1 pb-4">
        <UiTabs v-model="tab" :items="tabs" variant="segmented" size="sm" />
      </div>

      <UiTable
        :columns="columns"
        :rows="visible"
        compact
        min-width="46rem"
        empty-title="Nada pendiente aquí"
        empty-description="Cuando llegue un expediente a esta etapa aparecerá en la bandeja."
        empty-icon="check-circle"
        class="rounded-none! border-x-0! border-b-0! shadow-none!"
        @row-click="notImplemented('Detalle del expediente')"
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
      </UiTable>

      <template #footer>
        <p class="flex-1 text-[12px] text-text-muted">
          {{ visible.length }} de {{ pending.length }} pendientes en total
        </p>
        <UiButton variant="link" size="sm" @click="notImplemented('Listado de tesis')">
          Ir al listado completo
        </UiButton>
      </template>
    </UiCard>

    <!-- ── Tendencia y resultados ──────────────────────── -->
    <div class="grid items-start gap-5 lg:grid-cols-5">
      <UiCard
        class="min-w-0 lg:col-span-3"
        title="Sustentaciones por mes"
        description="Últimos seis meses, incluido el mes en curso."
        icon="calendar-check"
      >
        <UiBarChart
          :items="defensesPerMonth"
          label="Sustentaciones realizadas por mes"
          orientation="vertical"
          value-label="Sustentaciones"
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

    <!-- ── Sustentaciones · carga · actividad ───────────── -->
    <div class="grid items-start gap-5 lg:grid-cols-2 xl:grid-cols-3">
      <UiCard title="Próximas sustentaciones" icon="calendar-check">
        <template #actions>
          <UiIconButton
            icon="calendar"
            label="Ver cronograma"
            size="sm"
            @click="notImplemented('Cronograma de sustentaciones')"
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
                @click="notImplemented(`Acta de ${defense.code}`)"
              >
                Preparar acta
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
          <UiButton variant="link" size="sm" @click="notImplemented('Auditoría')">
            Auditoría
          </UiButton>
        </template>

        <UiTimeline :items="activity" relative compact />
      </UiCard>
    </div>
  </div>
</template>
