<script setup lang="ts">
import {
  UiAlert,
  UiAvatar,
  UiBadge,
  UiBarChart,
  UiButton,
  UiCard,
  UiDonutChart,
  UiDropdown,
  UiEmptyState,
  UiIcon,
  UiIconButton,
  UiPageHeader,
  UiProgress,
  UiSelect,
  UiStatCard,
  UiStatusBadge,
  UiTable,
  UiTabs,
  UiTimeline,
  UiTooltip,
  formatDateTime,
  formatRelative,
} from '@/ui'
import { usePanelAdministrador } from '@/composables/admin/usePanelAdministrador'

const {
  loading,
  errorDeCarga,
  lastUpdated,
  cargarTodo,
  stats,
  funnelChart,
  tabs,
  tab,
  pending,
  visible,
  columns,
  abrirTesis,
  alClicFila,
  defenses,
  defensesPerMonth,
  verdicts,
  cargaAsesor,
  withoutQuota,
  tonoCarga,
  activity,
  menuExportar,
  alExportar,
  defensesOverdue,
  capacidadAsesor,
  periodoEmbudo,
  tituloEmbudo,
  opcionesPeriodo,
  irADefensas,
  irAAuditoria,
} = usePanelAdministrador()
</script>


<template>
  <div class="flex flex-col gap-6">
    <UiPageHeader
      title="Panel de coordinación"
      description="Estado del flujo de tesis y los expedientes que esperan una acción tuya."
      icon="layout-dashboard"
    >
      <template #meta>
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
            @click="cargarTodo"
          />
        </UiTooltip>

        <UiDropdown align="end" :items="menuExportar" label="Exportar" @select="alExportar">
          <template #trigger>
            <UiButton variant="secondary" icon="download" icon-right="chevron-down">
              Exportar
            </UiButton>
          </template>
        </UiDropdown>
      </template>
    </UiPageHeader>

    <UiAlert v-if="errorDeCarga" tone="danger" title="No se pudo cargar">
      {{ errorDeCarga }}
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
      :title="tituloEmbudo"
      description="Expedientes en cada etapa del flujo, según su estado actual."
      icon="workflow"
    >
      <template #actions>
        <UiSelect v-model="periodoEmbudo" :options="opcionesPeriodo" size="sm" icon="calendar" class="w-48" />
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
        @row-click="alClicFila"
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
          <UiBadge tone="neutral" size="sm" icon="clock">
            {{ formatRelative(row.dueAt) }}
          </UiBadge>
        </template>

        <template #actions="{ row }">
          <div class="flex items-center justify-end gap-1">
            <UiTooltip content="Abrir expediente">
              <UiIconButton icon="external-link" label="Abrir expediente" size="sm" @click.stop="abrirTesis(row)" />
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
        title="Documentos y tribunales"
        description="Perfiles y proyectos según su paso por los tribunales."
        icon="scale"
      >
        <UiDonutChart :items="verdicts" label="Perfiles y proyectos frente a los tribunales" center-label="Documentos" :size="152" />
      </UiCard>
    </div>

    <!-- ── Defensas · carga · actividad ───────────── -->
    <div class="grid items-start gap-5 lg:grid-cols-2 xl:grid-cols-3">
      <UiCard title="Próximas defensas" icon="calendar-check">
        <template #actions>
          <UiIconButton
            icon="calendar"
            label="Ver defensas"
            size="sm"
            @click="irADefensas"
          />
        </template>

        <p
          v-if="defensesOverdue"
          class="mb-3 flex items-center gap-2 rounded-lg bg-warning-soft px-3 py-2 text-[12.5px] text-warning-soft-fg"
        >
          <UiIcon name="alert-triangle" :size="14" class="shrink-0" />
          <span class="flex-1">
            {{ defensesOverdue }} defensa{{ defensesOverdue === 1 ? '' : 's' }} con fecha vencida
            {{ defensesOverdue === 1 ? 'espera' : 'esperan' }} darse por realizada{{ defensesOverdue === 1 ? '' : 's' }}.
          </span>
          <UiButton variant="link" size="xs" @click="irADefensas">Revisar</UiButton>
        </p>

        <UiEmptyState
          v-if="!defenses.length"
          size="sm"
          icon="calendar-check"
          title="Sin defensas próximas"
          description="Cuando se programe una defensa aparecerá en esta lista."
        />

        <ul v-else class="flex flex-col gap-3">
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
                @click="irADefensas"
              >
                Ver detalle
              </UiButton>
            </div>
          </li>
        </ul>
      </UiCard>

      <UiCard
        title="Carga de asesores"
        :description="
          capacidadAsesor
            ? `Los docentes con más carga frente al tope de ${capacidadAsesor} tesis por docente.`
            : 'Los docentes con más carga frente al tope por docente.'
        "
        icon="user-check"
      >
        <UiEmptyState
          v-if="!cargaAsesor.length"
          size="sm"
          icon="user-check"
          title="Sin asesores con carga"
          description="Aún no hay tesis asignadas a docentes."
        />

        <ul v-else class="flex flex-col gap-3.5">
          <li v-for="advisor in cargaAsesor" :key="advisor.id">
            <div class="mb-1.5 flex items-center justify-between gap-3">
              <div class="flex min-w-0 items-center gap-2">
                <UiAvatar :name="advisor.nombre" size="xs" />
                <span class="truncate text-[13px] font-medium text-text">{{ advisor.nombre }}</span>
              </div>

              <span class="shrink-0 text-[12px] tabular-nums text-text-muted">
                {{ advisor.carga }} / {{ advisor.capacidad }}
                <span
                  v-if="advisor.carga >= advisor.capacidad"
                  class="ml-1.5 font-semibold text-danger"
                >
                  sin cupo
                </span>
              </span>
            </div>

            <UiProgress
              :value="advisor.carga"
              :max="advisor.capacidad"
              size="xs"
              :tone="tonoCarga((advisor.carga / advisor.capacidad) * 100)"
            />
          </li>
        </ul>

        <template #footer>
          <p class="flex-1 text-[12px] text-text-muted">
            {{ withoutQuota }} docente{{ withoutQuota === 1 ? '' : 's' }} sin cupo disponible
          </p>
          <UiButton variant="link" size="sm" to="/usuarios">
            Ver todos
          </UiButton>
        </template>
      </UiCard>

      <UiCard title="Actividad reciente" icon="history">
        <template #actions>
          <UiButton variant="link" size="sm" @click="irAAuditoria">
            Auditoría
          </UiButton>
        </template>

        <UiEmptyState
          v-if="!activity.length"
          size="sm"
          icon="history"
          title="Sin actividad reciente"
          description="Los cambios en expedientes se registrarán aquí."
        />

        <UiTimeline v-else :items="activity" relative compact />
      </UiCard>
    </div>
  </div>
</template>
