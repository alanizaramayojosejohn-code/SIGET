<script setup lang="ts">
import { computed } from 'vue'
import { storeToRefs } from 'pinia'
import { dictamenMeta, evalEstadoMeta, useJuradoStore } from '@/stores/jurado'
import { useAuthStore } from '@/stores/auth'
import {
  UiAlert,
  UiAvatar,
  UiBadge,
  UiBarChart,
  UiButton,
  UiCard,
  UiEmptyState,
  UiIcon,
  UiPageHeader,
  UiStatCard,
  formatDateTime,
  formatRelative,
  type ChartDatum,
} from '@/ui'

const auth = useAuthStore()
const store = useJuradoStore()
const { tesis, porEvaluar, proximasSustentaciones, actasPendientes } = storeToRefs(store)

const nombre = computed(() => auth.user?.name.replace(/^(Mg\.|Dr\.|Dra\.)\s*/, '').split(' ')[0] ?? '')

/** Nota final de cada tesis que ya dictaminé, de mayor a menor. */
const notas = computed<ChartDatum[]>(() =>
  tesis.value
    .filter((t) => store.estadoEval(t.id) === 'dictaminada' && store.notaDe(t.id) !== null)
    .map((t) => {
      const dictamen = store.evaluaciones[t.id].dictamen!
      return { key: t.id, label: t.estudiante, value: store.notaDe(t.id)!, hint: `${t.codigo} · ${dictamenMeta[dictamen].label}` }
    })
    .sort((a, b) => b.value - a.value),
)

const dayFmt = (iso: string) => new Date(iso).getDate()
const monthFmt = (iso: string) =>
  new Intl.DateTimeFormat('es-PE', { month: 'short' }).format(new Date(iso)).replace('.', '')
</script>

<template>
  <div class="flex flex-col gap-5 sm:gap-6">
    <UiPageHeader
      :title="`Hola, ${nombre}`"
      description="Tesis que debes evaluar, tus próximas sustentaciones y actas por firmar."
      icon="scale"
    />

    <UiAlert v-if="store.errorCarga" tone="danger" title="No se pudo cargar">
      {{ store.errorCarga }}
    </UiAlert>

    <UiAlert
      v-if="porEvaluar.length"
      tone="info"
      icon="file-check"
      :title="`${porEvaluar.length} tesis por evaluar`"
    >
      {{ store.tesisPorId(porEvaluar[0].id)?.estudiante }} espera tu dictamen.
    </UiAlert>

    <section class="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
      <UiStatCard label="Asignadas" :value="tesis.length" icon="book-open" tone="primary" hint="Tesis" />
      <UiStatCard label="Por evaluar" :value="porEvaluar.length" icon="file-check" tone="accent" hint="Sin dictamen" />
      <UiStatCard label="Defensas" :value="proximasSustentaciones.length" icon="calendar-check" tone="warning" hint="Próximas" />
      <UiStatCard
        label="Actas"
        :value="actasPendientes.length"
        icon="award"
        :tone="actasPendientes.length ? 'danger' : 'success'"
        hint="Por firmar"
      />
    </section>

    <div class="grid items-start gap-5 lg:grid-cols-5">
      <UiCard class="min-w-0 lg:col-span-3" title="Tesis por evaluar" description="Esperan tu dictamen." icon="file-check">
        <ul v-if="porEvaluar.length" class="flex flex-col gap-2.5">
          <li
            v-for="t in porEvaluar"
            :key="t.id"
            class="flex flex-col gap-2 rounded-xl border border-border bg-surface-2 p-3.5"
          >
            <div class="flex items-start justify-between gap-2">
              <p class="line-clamp-2 min-w-0 text-[13.5px] font-semibold text-text">{{ t.titulo }}</p>
              <UiBadge :tone="evalEstadoMeta[store.estadoEval(t.id)].tone" size="sm" class="shrink-0">
                {{ evalEstadoMeta[store.estadoEval(t.id)].label }}
              </UiBadge>
            </div>
            <p class="flex items-center gap-2 text-[12.5px] text-text-muted">
              <UiAvatar :name="t.estudiante" size="xs" />
              <span class="truncate">{{ t.estudiante }}</span>
              <span class="text-text-subtle">· informe {{ formatRelative(t.informe.at) }}</span>
            </p>
          </li>
        </ul>
        <UiEmptyState v-else icon="check-circle" title="Todo evaluado" description="No tienes tesis pendientes." />

        <template #footer>
          <UiButton variant="secondary" size="sm" icon="book-open" to="/tesis-asignadas" class="max-sm:w-full">
            Ver tesis asignadas
          </UiButton>
        </template>
      </UiCard>

      <UiCard class="min-w-0 lg:col-span-2" title="Próximas sustentaciones" icon="calendar-check">
        <ul v-if="proximasSustentaciones.length" class="flex flex-col gap-3">
          <li v-for="s in proximasSustentaciones" :key="s.id" class="flex items-center gap-3">
            <div class="grid size-12 shrink-0 place-items-center rounded-xl bg-primary-soft leading-none text-primary-soft-fg">
              <span class="text-[17px] font-bold">{{ dayFmt(s.at) }}</span>
              <span class="text-[10px] font-semibold uppercase">{{ monthFmt(s.at) }}</span>
            </div>
            <div class="min-w-0 flex-1">
              <p class="truncate text-[13.5px] font-medium text-text">{{ store.tesisPorId(s.tesisId)?.estudiante }}</p>
              <p class="truncate text-[12px] text-text-subtle">{{ formatDateTime(s.at) }}</p>
              <p class="flex items-center gap-1.5 truncate text-[12px] text-text-subtle">
                <UiIcon :name="s.modo === 'virtual' ? 'video' : 'map-pin'" :size="12" />{{ s.lugar }}
              </p>
            </div>
          </li>
        </ul>
        <UiEmptyState v-else icon="calendar" title="Sin sustentaciones próximas" />

        <template #footer>
          <UiButton variant="secondary" size="sm" icon="calendar-check" to="/sustentaciones" class="max-sm:w-full">
            Ver agenda
          </UiButton>
        </template>
      </UiCard>
    </div>

    <UiCard
      v-if="notas.length"
      title="Notas de tus dictámenes"
      description="Nota final ponderada de cada tesis que dictaminaste, frente al mínimo para aprobar."
      icon="bar-chart"
    >
      <UiBarChart
        :items="notas"
        label="Nota final de las tesis dictaminadas"
        value-label="Nota (0–20)"
        :max="20"
        :reference="{ value: store.NOTA_APROBATORIA, label: 'Mínimo para aprobar' }"
      />
    </UiCard>
  </div>
</template>
