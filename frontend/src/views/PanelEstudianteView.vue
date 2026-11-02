<script setup lang="ts">
import { computed, ref } from 'vue'
import {
  UiAlert,
  UiAvatar,
  UiBadge,
  UiButton,
  UiCard,
  UiDescriptionList,
  UiEmptyState,
  UiFileDrop,
  UiIcon,
  UiPageHeader,
  UiProgress,
  UiStatCard,
  UiStatusBadge,
  UiStepper,
  UiTimeline,
  UiTooltip,
  cn,
  formatDate,
  formatRelative,
  thesisFlow,
  thesisStatusMeta,
  useToast,
  type BadgeTone,
  type DescriptionItem,
  type IconName,
  type Step,
  type ThesisStatus,
  type TimelineItem,
} from '@/ui'

const toast = useToast()
const period = '2026-II'

/** ISO desplazado en días respecto a ahora. */
function inDays(days: number, hour = 12, minute = 0): string {
  const date = new Date()
  date.setDate(date.getDate() + days)
  date.setHours(hour, minute, 0, 0)
  return date.toISOString()
}

// ── Mi expediente ────────────────────────────────────────────
// Mismos datos que EXP-2026-0191 en el listado de tesis, para que ambas vistas concuerden.

const thesis = {
  code: 'EXP-2026-0191',
  studentCode: '2019-45088',
  title: 'Modelo predictivo de deserción universitaria mediante aprendizaje supervisado',
  line: 'Ciencia de datos',
  modality: 'Tesis',
  status: 'en_revision' as ThesisStatus,
  advisor: 'Mg. Carla Meneses Villar',
  advisorEmail: 'carla.meneses@siget.edu.pe',
  progress: 88,
  registeredAt: inDays(-128, 9),
  stageEnteredAt: inDays(-9, 11, 5),
  updatedAt: inDays(-1, 11, 5),
}

const currentStageIndex = computed(() => thesisFlow.indexOf(thesis.status))

const stepperSteps = computed<Step[]>(() =>
  thesisFlow.map((status) => ({
    key: status,
    label: thesisStatusMeta[status].label,
    icon: thesisStatusMeta[status].icon,
  })),
)

const details = computed<DescriptionItem[]>(() => [
  { key: 'advisor', label: 'Asesor', value: thesis.advisor, icon: 'user-check' },
  { key: 'line', label: 'Línea de investigación', value: thesis.line, icon: 'tag' },
  { key: 'modality', label: 'Modalidad', value: thesis.modality, icon: 'book-open' },
  { key: 'registeredAt', label: 'Propuesta registrada', value: formatDate(thesis.registeredAt), icon: 'calendar' },
])

const daysInStage = computed(() =>
  Math.round((Date.now() - new Date(thesis.stageEnteredAt).getTime()) / 86_400_000),
)

// ── Observaciones del asesor ───────────────────────────────────

interface Observation {
  id: string
  chapter: string
  detail: string
  at: string
  resolved: boolean
}

const observations = ref<Observation[]>([
  {
    id: 'o1',
    chapter: 'Capítulo III · Metodología',
    detail: 'Falta justificar la elección de validación cruzada frente a un simple hold-out.',
    at: inDays(-1, 11, 5),
    resolved: false,
  },
  {
    id: 'o2',
    chapter: 'Capítulo IV · Resultados',
    detail: 'La matriz de confusión no incluye las métricas por clase minoritaria (precisión y recall).',
    at: inDays(-4, 16, 40),
    resolved: false,
  },
])

const openObservations = computed(() => observations.value.filter((item) => !item.resolved))

function markResolved(id: string) {
  const target = observations.value.find((item) => item.id === id)
  if (!target) return
  target.resolved = true
  toast.success('Observación marcada como levantada', {
    description: 'Tu asesora verá el cambio al revisar la siguiente versión.',
    icon: 'check-circle',
  })
}

// ── Entregables ────────────────────────────────────────────────

type DeliverableStatus = 'entregado' | 'pendiente' | 'observado'

interface Deliverable {
  id: string
  label: string
  status: DeliverableStatus
  date?: string
}

const deliverables: Deliverable[] = [
  { id: 'd1', label: 'Plan de tesis', status: 'entregado', date: thesis.registeredAt },
  { id: 'd2', label: 'Informe de avance I', status: 'entregado', date: inDays(-66, 10) },
  { id: 'd3', label: 'Informe de avance II', status: 'entregado', date: inDays(-30, 15) },
  { id: 'd4', label: 'Informe final', status: 'observado', date: thesis.updatedAt },
]

const deliverableMeta: Record<DeliverableStatus, { label: string; tone: BadgeTone; icon: IconName }> = {
  entregado: { label: 'Entregado', tone: 'success', icon: 'check-circle' },
  pendiente: { label: 'Pendiente', tone: 'neutral', icon: 'clock' },
  observado: { label: 'Con observaciones', tone: 'warning', icon: 'alert-triangle' },
}

const newVersion = ref<File[]>([])

function submitNewVersion() {
  if (!newVersion.value.length) return
  toast.info('Carga de informe final', {
    description: 'Se habilitará al conectar el backend.',
    icon: 'info',
  })
  newVersion.value = []
}

// ── Actividad de mi expediente ──────────────────────────────────

const activity: TimelineItem[] = [
  {
    id: 1,
    title: 'Informe final cargado · versión 2',
    description: 'Con la matriz de confusión de los tres modelos comparados.',
    date: thesis.updatedAt,
    actor: 'Diego Mamani Peralta',
    actorRole: 'Tú',
    icon: 'upload',
    tone: 'accent',
  },
  {
    id: 2,
    title: 'Observación registrada',
    description: 'Falta justificar la validación cruzada frente al hold-out (capítulo III).',
    date: inDays(-1, 11, 5),
    actor: 'Mg. Carla Meneses Villar',
    actorRole: 'Asesora',
    icon: 'message-square',
    tone: 'warning',
  },
  {
    id: 3,
    title: 'Observación registrada',
    description: 'Faltan métricas por clase minoritaria (capítulo IV).',
    date: inDays(-4, 16, 40),
    actor: 'Mg. Carla Meneses Villar',
    actorRole: 'Asesora',
    icon: 'message-square',
    tone: 'warning',
  },
  {
    id: 4,
    title: 'Informe final cargado · versión 1',
    description: 'Primera versión completa enviada a revisión del asesor.',
    date: inDays(-9, 11, 5),
    actor: 'Diego Mamani Peralta',
    actorRole: 'Tú',
    icon: 'upload',
    tone: 'primary',
  },
]

function notImplemented(what: string) {
  toast.info(what, { description: 'Se habilitará al conectar el backend.', icon: 'info' })
}
</script>

<template>
  <div class="flex flex-col gap-6">
    <UiPageHeader
      title="Mi tesis"
      :description="`Estado de tu expediente en el periodo ${period} y lo que falta para avanzar a la siguiente etapa.`"
      icon="graduation-cap"
    >
      <template #meta>
        <UiBadge tone="primary" icon="calendar">Periodo {{ period }}</UiBadge>
        <UiBadge tone="outline" icon="user">{{ thesis.studentCode }}</UiBadge>
        <UiBadge tone="outline" icon="history">
          Actualizado {{ formatRelative(thesis.updatedAt) }}
        </UiBadge>
      </template>

      <template #actions>
        <UiButton variant="secondary" icon="calendar" @click="notImplemented('Cronograma de mi expediente')">
          Ver cronograma
        </UiButton>
        <UiButton icon="upload" @click="notImplemented('Carga de avance')">
          Subir avance
        </UiButton>
      </template>
    </UiPageHeader>

    <!-- ── Aviso de observaciones abiertas ─────────────────── -->
    <UiAlert
      v-if="openObservations.length"
      tone="warning"
      title="Tienes observaciones por levantar"
      icon="alert-triangle"
    >
      Tu asesora registró {{ openObservations.length }} observación{{
        openObservations.length === 1 ? '' : 'es'
      }}
      sobre tu informe final. Levántalas antes de subir la siguiente versión.

      <template #actions>
        <UiButton size="sm" variant="secondary" @click="notImplemented('Detalle de observaciones')">
          Ver detalle
        </UiButton>
      </template>
    </UiAlert>

    <!-- ── Indicadores ──────────────────────────────────── -->
    <section class="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <UiStatCard
        label="Avance del expediente"
        :value="`${thesis.progress}%`"
        icon="trending-up"
        tone="accent"
        hint="Según los entregables aceptados"
      />
      <UiStatCard
        label="Observaciones abiertas"
        :value="openObservations.length"
        icon="message-square"
        :tone="openObservations.length ? 'warning' : 'success'"
        hint="Capítulos III y IV"
      />
      <UiStatCard
        label="Días en esta etapa"
        :value="daysInStage"
        icon="clock"
        tone="primary"
        hint="Desde que entró a revisión"
      />
      <UiStatCard
        label="Próxima sustentación"
        value="Por definir"
        icon="calendar-check"
        tone="neutral"
        hint="Se programa tras aprobar el informe final"
      />
    </section>

    <!-- ── Mi expediente ────────────────────────────────── -->
    <UiCard
      title="Mi expediente"
      description="Avance de tu tesis dentro del flujo académico."
      icon="book-open"
    >
      <div class="flex flex-col gap-1">
        <div class="flex flex-wrap items-center gap-2">
          <span class="font-mono text-[12px] font-semibold text-text-muted">{{ thesis.code }}</span>
          <UiStatusBadge :status="thesis.status" size="sm" />
        </div>
        <p class="text-[14.5px] font-medium text-text">{{ thesis.title }}</p>
      </div>

      <div class="mt-5 overflow-x-auto pb-1">
        <UiStepper :steps="stepperSteps" :current="currentStageIndex" class="min-w-[40rem]" />
      </div>

      <div class="mt-6 grid gap-6 lg:grid-cols-[1fr_auto]">
        <UiDescriptionList :items="details" :columns="2" />

        <div class="flex flex-col items-start gap-1.5 lg:items-end">
          <span class="text-[12px] text-text-muted">Avance general</span>
          <div class="w-full min-w-[12rem]">
            <UiProgress :value="thesis.progress" size="sm" tone="accent" show-value />
          </div>
        </div>
      </div>
    </UiCard>

    <!-- ── Observaciones · entregables ──────────────────── -->
    <div class="grid items-start gap-5 lg:grid-cols-2">
      <UiCard
        title="Observaciones del asesor"
        description="Lo que tu asesora pidió corregir en el informe final."
        icon="message-square"
      >
        <ul v-if="observations.length" class="flex flex-col gap-3">
          <li
            v-for="observation in observations"
            :key="observation.id"
            :class="
              cn(
                'rounded-xl border p-3.5 transition-colors',
                observation.resolved
                  ? 'border-border bg-surface-2 opacity-70'
                  : 'border-warning/30 bg-warning-soft/40',
              )
            "
          >
            <div class="flex items-start justify-between gap-2">
              <p class="text-[13px] font-semibold text-text">{{ observation.chapter }}</p>
              <UiBadge :tone="observation.resolved ? 'success' : 'warning'" size="sm">
                {{ observation.resolved ? 'Levantada' : 'Pendiente' }}
              </UiBadge>
            </div>

            <p class="mt-1.5 text-[12.5px] leading-relaxed text-text-muted">
              {{ observation.detail }}
            </p>

            <div class="mt-2.5 flex items-center justify-between gap-2">
              <span class="text-[11px] text-text-subtle">{{ formatRelative(observation.at) }}</span>

              <UiButton
                v-if="!observation.resolved"
                variant="link"
                size="xs"
                @click="markResolved(observation.id)"
              >
                Marcar como levantada
              </UiButton>
            </div>
          </li>
        </ul>

        <UiEmptyState
          v-else
          icon="check-circle"
          title="Sin observaciones"
          description="Tu asesora no ha registrado observaciones en esta versión."
        />
      </UiCard>

      <UiCard
        title="Entregables"
        description="Documentos del flujo de tesis y su estado actual."
        icon="folder"
      >
        <ul class="flex flex-col gap-2.5">
          <li
            v-for="item in deliverables"
            :key="item.id"
            class="flex items-center gap-3 rounded-xl border border-border bg-surface-2 p-3"
          >
            <span class="grid size-9 shrink-0 place-items-center rounded-lg bg-surface-3 text-text-muted">
              <UiIcon name="file-text" :size="16" />
            </span>
            <div class="min-w-0 flex-1">
              <p class="truncate text-[13px] font-medium text-text">{{ item.label }}</p>
              <p v-if="item.date" class="text-[11.5px] text-text-subtle">
                {{ formatDate(item.date) }}
              </p>
            </div>
            <UiBadge :tone="deliverableMeta[item.status].tone" :icon="deliverableMeta[item.status].icon" size="sm">
              {{ deliverableMeta[item.status].label }}
            </UiBadge>
          </li>
        </ul>

        <div class="mt-4 border-t border-border-subtle pt-4">
          <UiFileDrop
            v-model="newVersion"
            label="Subir nueva versión del informe final"
            hint="Súbelo después de levantar las observaciones pendientes."
            accept=".pdf,.docx"
          />
        </div>

        <template #footer>
          <p class="flex-1 text-[12px] text-text-muted">
            {{ deliverables.filter((d) => d.status === 'entregado').length }} de {{ deliverables.length }}
            entregables aceptados
          </p>
          <UiButton size="sm" :disabled="!newVersion.length" icon="upload" @click="submitNewVersion">
            Enviar
          </UiButton>
        </template>
      </UiCard>
    </div>

    <!-- ── Sustentación · actividad ─────────────────────── -->
    <div class="grid items-start gap-5 lg:grid-cols-2">
      <UiCard title="Próxima sustentación" icon="calendar-check">
        <UiEmptyState
          icon="calendar-check"
          title="Aún no se programa"
          description="Se programará una fecha cuando tu informe final sea aprobado por tu asesora."
        />
      </UiCard>

      <UiCard title="Mi asesora" icon="user-check">
        <div class="flex items-center gap-3">
          <UiAvatar :name="thesis.advisor" size="md" />
          <div class="min-w-0">
            <p class="truncate text-[13.5px] font-semibold text-text">{{ thesis.advisor }}</p>
            <p class="truncate text-[12px] text-text-subtle">{{ thesis.advisorEmail }}</p>
          </div>
        </div>

        <p class="mt-4 text-[12.5px] leading-relaxed text-text-muted">
          Cualquier duda sobre las observaciones o el cronograma, coordínala directamente con tu
          asesora antes de subir una nueva versión.
        </p>

        <template #footer>
          <UiTooltip content="Próximamente: mensajería interna">
            <UiButton variant="secondary" size="sm" icon="message-square" disabled>
              Escribir a mi asesora
            </UiButton>
          </UiTooltip>
        </template>
      </UiCard>
    </div>

    <UiCard title="Actividad de mi expediente" icon="history">
      <UiTimeline :items="activity" relative compact />
    </UiCard>
  </div>
</template>
