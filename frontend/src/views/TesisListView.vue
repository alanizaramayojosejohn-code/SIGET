<script setup lang="ts">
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
  type DropdownItem,
} from '@/ui'
import CambiarAsesorModal from '@/components/CambiarAsesorModal.vue'
import { useTesisListado } from '@/composables/admin/useTesisListado'

const {
  rows,
  loading,
  loadError,
  scope,
  search,
  status,
  line,
  advisor,
  tabs,
  statusOptions,
  lineOptions,
  advisorOptions,
  hasFilters,
  clearFilters,
  filtered,
  sorted,
  page,
  perPage,
  paged,
  selected,
  sort,
  columns,
  rowMenu,
  changeAdvisorRow,
  changeAdvisorOpen,
  loadTheses,
  openThesis,
  onRowMenu,
  crumbs,
  exportMenu,
  exportRows,
  onExport,
  progressTone,
  advisorModalOpen,
  advisorChoice,
  advisorChoiceOptions,
  advisorSaving,
  selectedWithoutAdvisor,
  canAssignAdvisor,
  openAdvisorModal,
  assignAdvisor,
  chosenAdvisor,
  remainingQuota,
} = useTesisListado()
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
        <UiButton size="xs" variant="secondary" icon="scale" to="/designaciones">
          Designar tribunal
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
          {{ chosenAdvisor.nombre }} tiene {{ remainingQuota }} lugar{{ remainingQuota === 1 ? '' : 'es' }} libre{{ remainingQuota === 1 ? '' : 's' }}:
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

    <CambiarAsesorModal
      v-if="changeAdvisorRow"
      v-model:open="changeAdvisorOpen"
      :tesis-id="changeAdvisorRow.id"
      :codigo="changeAdvisorRow.code"
      :asesor-nombre="changeAdvisorRow.advisor"
      @done="loadTheses(true)"
    />
  </div>
</template>
