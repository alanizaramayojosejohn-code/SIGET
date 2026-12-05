<script setup lang="ts">
import {
  UiAlert,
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
} from '@/ui'
import { useDesignaciones } from '@/composables/admin/useDesignaciones'

const {
  capacity,
  pendingAdvisors,
  pendingJury,
  loading,
  loadError,
  scope,
  tabs,
  stats,
  history,
  advisorModalOpen,
  advisorTarget,
  selectedAdvisor,
  advisorOptions,
  selectedAdvisorFull,
  advisorTargetDetails,
  openAdvisorModal,
  saving,
  confirmAdvisor,
  juryModalOpen,
  juryTarget,
  president,
  secretary,
  vocal,
  juryOptions,
  juryTargetDetails,
  hasDuplicateJury,
  juryComplete,
  openJuryModal,
  confirmJury,
  advisorColumns,
  juryColumns,
  crumbs,
} = useDesignaciones()
</script>


<template>
  <div class="flex flex-col gap-6">
    <UiPageHeader
      title="Designaciones"
      description="Asigna asesores a propuestas nuevas y designa jurados para los expedientes listos."
      icon="scale"
      :breadcrumbs="crumbs"
    >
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
