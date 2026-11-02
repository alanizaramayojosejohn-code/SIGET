<script setup lang="ts">
import { computed, ref } from 'vue'
import { JURADO_NOMBRE, useJuradoStore } from '@/stores/jurado'
import {
  UiAvatar,
  UiBadge,
  UiCard,
  UiEmptyState,
  UiIcon,
  UiPageHeader,
  UiTabs,
  formatRelative,
  type TabItem,
} from '@/ui'

const store = useJuradoStore()

const vista = ref<'proximas' | 'realizadas'>('proximas')

const tabs = computed<TabItem[]>(() => [
  { value: 'proximas', label: 'Próximas', icon: 'calendar-check', count: store.sustentaciones.filter((s) => s.estado === 'programada').length },
  { value: 'realizadas', label: 'Realizadas', icon: 'check-circle', count: store.sustentaciones.filter((s) => s.estado === 'realizada').length },
])

const lista = computed(() =>
  store.sustentaciones
    .filter((s) => (vista.value === 'proximas' ? s.estado === 'programada' : s.estado === 'realizada'))
    .sort((a, b) =>
      vista.value === 'proximas'
        ? new Date(a.at).getTime() - new Date(b.at).getTime()
        : new Date(b.at).getTime() - new Date(a.at).getTime(),
    ),
)

const dayFmt = (iso: string) => new Date(iso).getDate()
const monthFmt = (iso: string) =>
  new Intl.DateTimeFormat('es-PE', { month: 'short' }).format(new Date(iso)).replace('.', '')
const fechaLarga = (iso: string) =>
  new Intl.DateTimeFormat('es-PE', { weekday: 'long', hour: '2-digit', minute: '2-digit' }).format(new Date(iso))
</script>

<template>
  <div class="flex flex-col gap-5 sm:gap-6">
    <UiPageHeader
      title="Sustentaciones"
      description="Tu agenda como miembro del jurado: fecha, lugar y quiénes te acompañan."
      icon="calendar-check"
    />

    <UiTabs v-model="vista" :items="tabs" variant="segmented" fill class="sm:w-fit" />

    <ul v-if="lista.length" class="grid gap-4 md:grid-cols-2">
      <li v-for="s in lista" :key="s.id" class="min-w-0">
        <UiCard class="h-full">
          <div class="flex items-start gap-3">
            <div class="grid size-14 shrink-0 place-items-center rounded-xl bg-primary-soft leading-none text-primary-soft-fg">
              <span class="text-[20px] font-bold">{{ dayFmt(s.at) }}</span>
              <span class="text-[10.5px] font-semibold uppercase">{{ monthFmt(s.at) }}</span>
            </div>
            <div class="min-w-0 flex-1">
              <p class="text-[15px] font-semibold text-text">{{ store.tesisPorId(s.tesisId)?.estudiante }}</p>
              <p class="text-[12.5px] text-text-muted capitalize">{{ fechaLarga(s.at) }}</p>
              <p v-if="s.estado === 'programada'" class="text-[12px] text-text-subtle">{{ formatRelative(s.at) }}</p>
            </div>
            <UiBadge :tone="s.modo === 'virtual' ? 'info' : 'teal'" size="sm" class="shrink-0">
              {{ s.modo === 'virtual' ? 'Virtual' : 'Presencial' }}
            </UiBadge>
          </div>

          <p class="mt-3 line-clamp-2 text-[13px] leading-relaxed text-text-muted">
            {{ store.tesisPorId(s.tesisId)?.titulo }}
          </p>

          <p class="mt-3 flex items-center gap-2 text-[12.5px] text-text-muted">
            <UiIcon :name="s.modo === 'virtual' ? 'video' : 'map-pin'" :size="14" />{{ s.lugar }}
          </p>

          <div class="mt-4">
            <p class="mb-2 text-[11.5px] font-semibold tracking-wide text-text-subtle uppercase">Jurado</p>
            <ul class="flex flex-col gap-1.5">
              <li v-for="m in [JURADO_NOMBRE, ...s.colegas]" :key="m" class="flex items-center gap-2.5">
                <UiAvatar :name="m" size="xs" />
                <span class="min-w-0 truncate text-[12.5px] text-text">{{ m }}</span>
                <UiBadge v-if="m === JURADO_NOMBRE" tone="primary" size="sm">Tú</UiBadge>
              </li>
            </ul>
          </div>

          <template v-if="s.estado === 'realizada'" #footer>
            <UiBadge :tone="s.cerrada ? 'success' : 'warning'" :icon="s.cerrada ? 'check-circle' : 'clock'" class="flex-1 justify-center">
              {{ s.cerrada ? 'Acta cerrada' : 'Acta pendiente' }}
            </UiBadge>
          </template>
        </UiCard>
      </li>
    </ul>
    <UiEmptyState
      v-else
      bordered
      icon="calendar"
      :title="vista === 'proximas' ? 'Sin sustentaciones próximas' : 'Aún no participas en sustentaciones'"
    />
  </div>
</template>
