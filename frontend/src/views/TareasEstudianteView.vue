<script setup lang="ts">
import { computed, ref } from 'vue'
import { storeToRefs } from 'pinia'
import { useEstudianteStore } from '@/stores/estudiante'
import type { Tarea, TareaEstado } from '@/models/estudiante.model'
import {
  UiBadge,
  UiEmptyState,
  UiAlert,
  UiIcon,
  UiPageHeader,
  UiSkeleton,
  UiTabs,
  cn,
  formatDate,
  formatRelative,
  type IconName,
  type TabItem,
  tareaEstadoMeta,
} from '@/ui'

const store = useEstudianteStore()
const { tareas, cargando, errorCarga } = storeToRefs(store)

type Filtro = 'todas' | 'por_hacer' | 'enviadas'

const filtro = ref<Filtro>('por_hacer')

const matchers: Record<Filtro, (t: Tarea) => boolean> = {
  todas: () => true,
  por_hacer: (t) => t.estado === 'pendiente' || t.estado === 'observado',
  enviadas: (t) => t.estado === 'entregado' || t.estado === 'aprobado',
}

const tabs = computed<TabItem[]>(() => [
  { value: 'por_hacer', label: 'Por hacer', count: tareas.value.filter(matchers.por_hacer).length },
  { value: 'enviadas', label: 'Enviadas', count: tareas.value.filter(matchers.enviadas).length },
  { value: 'todas', label: 'Todas', count: tareas.value.length },
])

/** Cuándo se publicó; si falta, la fecha límite hace de respaldo. */
const publicadaEn = (t: Tarea) => new Date(t.publicada ?? t.limite).getTime()

/** Como en Classroom: lo publicado más recientemente va arriba. */
const visibles = computed(() =>
  tareas.value.filter(matchers[filtro.value]).sort((a, b) => publicadaEn(b) - publicadaEn(a)),
)

function vencida(t: Tarea): boolean {
  return (t.estado === 'pendiente' || t.estado === 'observado') && new Date(t.limite).getTime() < Date.now()
}

const iconoEstado: Record<TareaEstado, { icon: IconName; clase: string }> = {
  pendiente: { icon: 'clipboard-list', clase: 'bg-accent-soft text-accent' },
  observado: { icon: 'alert-triangle', clase: 'bg-warning-soft text-warning' },
  entregado: { icon: 'send', clase: 'bg-surface-3 text-text-muted' },
  aprobado: { icon: 'check-circle', clase: 'bg-success-soft text-success' },
}

function pie(t: Tarea): string {
  if (t.estado === 'aprobado') return 'Aprobada'
  if (t.estado === 'entregado') return 'Entregada · en revisión'
  return `${vencida(t) ? 'Venció' : 'Entrega'} ${formatDate(t.limite, { year: undefined })}`
}
</script>

<template>
  <div class="flex flex-col gap-5 sm:gap-6">
    <UiPageHeader
      title="Mis tareas"
      description="Lo que tus tutores publicaron para ti. Ábrela para ver las indicaciones, el material de ayuda y entregar."
      icon="clipboard-list"
    />

    <UiTabs v-model="filtro" :items="tabs" variant="segmented" fill class="sm:w-fit" />

    <UiAlert v-if="errorCarga" tone="danger" title="Sin conexión con el servidor">
      {{ errorCarga }}
      <button type="button" class="ml-1 font-medium underline" @click="store.cargarTareas()">Reintentar</button>
    </UiAlert>

    <div v-else-if="cargando && !tareas.length" class="flex flex-col gap-px overflow-hidden rounded-2xl border border-border">
      <UiSkeleton v-for="n in 4" :key="n" class="h-[72px] rounded-none" />
    </div>

    <ul
      v-else-if="visibles.length"
      class="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-surface"
    >
      <li v-for="tarea in visibles" :key="tarea.id">
        <router-link
          :to="{ name: 'tarea-detalle', params: { id: tarea.id } }"
          class="group flex items-center gap-3.5 px-4 py-3.5 transition-colors hover:bg-surface-2 focus-visible:bg-surface-2 focus-visible:outline-none sm:gap-4 sm:px-5"
        >
          <span
            :class="cn('grid size-10 shrink-0 place-items-center rounded-full', iconoEstado[tarea.estado].clase)"
          >
            <UiIcon :name="iconoEstado[tarea.estado].icon" :size="18" />
          </span>

          <div class="min-w-0 flex-1">
            <p class="truncate text-[14.5px] font-semibold text-text group-hover:text-accent">
              {{ tarea.titulo }}
            </p>
            <p class="mt-0.5 truncate text-[12.5px] text-text-muted">
              {{ store.tutorPorId(tarea.tutorId)?.nombre }}
              <span class="text-text-subtle">· publicada {{ formatRelative(tarea.publicada ?? tarea.limite) }}</span>
            </p>
            <p
              :class="
                cn(
                  'mt-1 flex items-center gap-1.5 text-[12px] sm:hidden',
                  vencida(tarea) ? 'font-medium text-danger' : 'text-text-subtle',
                )
              "
            >
              <UiIcon name="clock" :size="12" />
              {{ pie(tarea) }}
            </p>
          </div>

          <div class="hidden shrink-0 flex-col items-end gap-1.5 sm:flex">
            <UiBadge :tone="tareaEstadoMeta[tarea.estado].tone" :icon="tareaEstadoMeta[tarea.estado].icon" size="sm">
              {{ tareaEstadoMeta[tarea.estado].label }}
            </UiBadge>
            <p :class="cn('text-[12px]', vencida(tarea) ? 'font-medium text-danger' : 'text-text-subtle')">
              {{ pie(tarea) }}
            </p>
          </div>

          <UiIcon
            name="chevron-right"
            :size="16"
            class="shrink-0 text-text-subtle transition-transform group-hover:translate-x-0.5"
          />
        </router-link>
      </li>
    </ul>

    <UiEmptyState
      v-else
      bordered
      icon="check-circle"
      title="Nada por aquí"
      description="No hay tareas en esta lista."
    />
  </div>
</template>
