<script setup lang="ts">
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
  thesisStatusMeta,
} from '@/ui'
import { useCronograma } from '@/composables/admin/useCronograma'

const {
  currentStageKey,
  steps,
  onStepSelect,
  selectedStageMeta,
  selectedStageCount,
  selectedStageDue,
  selectedStageIsPast,
  scope,
  scopeTabs,
  visibleDefenses,
  nextDefense,
  thisMonthCount,
  modeTone,
  statusMeta,
  irADefensa,
  readyToSchedule,
  enJurado,
  readyOptions,
  history,
  loading,
  loadError,
  isAdmin,
  modalOpen,
  selectedReady,
  date,
  time,
  mode,
  place,
  note,
  modeOptions,
  selectedReadyDetails,
  canConfirm,
  openModal,
  saving,
  confirmSchedule,
  crumbs,
} = useCronograma()
</script>


<template>
  <div class="flex flex-col gap-6">
    <UiPageHeader
      title="Cronograma"
      description="Hitos del flujo de tesis y defensas programadas para el periodo."
      icon="calendar"
      :breadcrumbs="crumbs"
    >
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
        :value="thesisStatusMeta[currentStageKey].etiqueta"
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
      description="Fecha límite de cada etapa del flujo de tesis en el periodo."
      icon="workflow"
    >
      <UiStepper :steps="steps" :current="currentStageKey" clickable @select="onStepSelect" />

      <div class="mt-6 flex flex-col gap-3 rounded-xl border border-border bg-surface-2 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div class="flex items-start gap-3">
          <div :class="cn('grid size-10 shrink-0 place-items-center rounded-xl bg-surface-3')">
            <UiIcon :name="selectedStageMeta.icono" :size="18" class="text-text-muted" />
          </div>
          <div>
            <p class="text-[13.5px] font-semibold text-text">{{ selectedStageMeta.etiqueta }}</p>
            <p class="mt-0.5 text-[12.5px] text-text-muted">{{ selectedStageMeta.pista }}</p>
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

            <UiButton
              variant="link"
              size="xs"
              @click="irADefensa(defense)"
            >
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
