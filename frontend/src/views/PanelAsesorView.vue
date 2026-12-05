<script setup lang="ts">
import { computed } from 'vue'
import { storeToRefs } from 'pinia'
import { useAsesorStore } from '@/stores/asesor'
import { eventoTipoMeta } from '@/stores/estudiante'
import { useAuthStore } from '@/stores/auth'
import {
  UiAlert,
  UiAvatar,
  UiBadge,
  UiButton,
  UiCard,
  UiDonutChart,
  UiEmptyState,
  UiIcon,
  UiPageHeader,
  UiProgress,
  UiStatCard,
  formatRelative,
  thesisStatusMeta,
  type ChartDatum,
} from '@/ui'

const auth = useAuthStore()
const store = useAsesorStore()
const { estudiantes, maestras, asignaciones, porRevisar, vencidas, proximosEventos } = storeToRefs(store)

const nombre = computed(() => auth.user?.name.replace(/^(Mg\.|Dr\.)\s*/, '').split(' ')[0] ?? '')
const eventos = computed(() => proximosEventos.value.slice(0, 5))
const revisionTop = computed(() => porRevisar.value.slice(0, 4))

/** Todas las entregas de mis estudiantes por estado: «Por revisar» es lo que espera mi acción. */
const porEstado = computed<ChartDatum[]>(() => {
  const count = (estado: string) => asignaciones.value.filter((a) => a.tarea.estado === estado).length
  return [
    { key: 'pendiente', label: 'Sin entregar', value: count('pendiente'), color: 'pending', icon: 'clock' },
    { key: 'entregado', label: 'Por revisar', value: count('entregado'), color: 'progress', icon: 'inbox' },
    { key: 'observado', label: 'Con observaciones', value: count('observado'), color: 'warning', icon: 'alert-triangle' },
    { key: 'aprobado', label: 'Aprobadas', value: count('aprobado'), color: 'good', icon: 'check-circle' },
  ]
})

const dayFmt = (iso: string) => new Date(iso).getDate()
const monthFmt = (iso: string) =>
  new Intl.DateTimeFormat('es-PE', { month: 'short' }).format(new Date(iso)).replace('.', '')
const timeFmt = (iso: string) =>
  new Intl.DateTimeFormat('es-PE', { hour: '2-digit', minute: '2-digit' }).format(new Date(iso))
</script>

<template>
  <div class="flex flex-col gap-5 sm:gap-6">
    <UiPageHeader
      :title="`Hola, ${nombre}`"
      description="Resumen de tus estudiantes, lo que debes revisar y lo que viene en tu agenda."
      icon="user-check"
    />

    <UiAlert
      v-if="porRevisar.length"
      tone="info"
      icon="inbox"
      :title="`${porRevisar.length} entrega${porRevisar.length === 1 ? '' : 's'} por revisar`"
    >
      La más antigua llegó {{ formatRelative(store.ultimaEntrega(porRevisar[0].tarea).at) }}.
    </UiAlert>

    <section class="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
      <UiStatCard label="Estudiantes" :value="estudiantes.length" icon="users" tone="primary" hint="Asignados" />
      <UiStatCard label="Por revisar" :value="porRevisar.length" icon="inbox" tone="accent" hint="Entregas" />
      <UiStatCard
        label="Vencidas"
        :value="vencidas.length"
        icon="alert-triangle"
        :tone="vencidas.length ? 'danger' : 'success'"
        hint="Sin entregar"
      />
      <UiStatCard label="Activas" :value="maestras.length" icon="clipboard-list" tone="warning" hint="Entregas creadas" />
    </section>

    <div class="grid items-start gap-5 lg:grid-cols-5">
      <UiCard class="min-w-0 lg:col-span-3" title="Por revisar" description="Las más antiguas primero." icon="inbox">
        <ul v-if="revisionTop.length" class="flex flex-col gap-2.5">
          <li
            v-for="a in revisionTop"
            :key="a.tarea.id"
            class="flex items-center gap-3 rounded-xl border border-border bg-surface-2 p-3"
          >
            <UiAvatar :name="store.estudiantePorId(a.estudianteId)?.nombre" size="sm" />
            <div class="min-w-0 flex-1">
              <p class="truncate text-[13.5px] font-medium text-text">{{ a.tarea.titulo }}</p>
              <p class="truncate text-[12px] text-text-subtle">
                {{ store.estudiantePorId(a.estudianteId)?.nombre }} ·
                {{ formatRelative(store.ultimaEntrega(a.tarea).at) }}
              </p>
            </div>
            <UiIcon name="file-text" :size="16" class="shrink-0 text-text-subtle" />
          </li>
        </ul>
        <UiEmptyState v-else icon="check-circle" title="Todo revisado" description="No hay entregas esperando." />

        <template #footer>
          <UiButton variant="secondary" size="sm" icon="inbox" to="/revision" class="max-sm:w-full">Ir a revisión</UiButton>
        </template>
      </UiCard>

      <UiCard class="min-w-0 lg:col-span-2" title="Próximos eventos" description="Tu agenda." icon="calendar">
        <ul v-if="eventos.length" class="flex flex-col gap-3">
          <li v-for="evento in eventos" :key="evento.id" class="flex items-center gap-3">
            <div class="grid size-12 shrink-0 place-items-center rounded-xl bg-primary-soft leading-none text-primary-soft-fg">
              <span class="text-[17px] font-bold">{{ dayFmt(evento.at) }}</span>
              <span class="text-[10px] font-semibold uppercase">{{ monthFmt(evento.at) }}</span>
            </div>
            <div class="min-w-0 flex-1">
              <p class="truncate text-[13.5px] font-medium text-text">{{ evento.titulo }}</p>
              <p class="truncate text-[12px] text-text-subtle">{{ evento.detalle }} · {{ timeFmt(evento.at) }}</p>
            </div>
            <UiBadge :tone="eventoTipoMeta[evento.tipo].tone" size="sm" class="hidden sm:inline-flex">
              {{ eventoTipoMeta[evento.tipo].label }}
            </UiBadge>
          </li>
        </ul>
        <UiEmptyState v-else icon="calendar" title="Sin eventos próximos" />
      </UiCard>
    </div>

    <div class="grid items-start gap-5 lg:grid-cols-5">
    <UiCard class="min-w-0 lg:col-span-2" title="Estado de las entregas" description="De todos tus estudiantes." icon="bar-chart">
      <UiDonutChart :items="porEstado" label="Entregas de mis estudiantes por estado" center-label="Entregas" :size="152" />
    </UiCard>

    <UiCard class="min-w-0 lg:col-span-3" title="Mis estudiantes" description="Avance de cada tesis." icon="users">
      <ul class="grid gap-3 md:grid-cols-2">
        <li
          v-for="e in estudiantes"
          :key="e.id"
          class="flex min-w-0 flex-col gap-2.5 rounded-xl border border-border bg-surface-2 p-3.5"
        >
          <div class="flex items-center gap-3">
            <UiAvatar :name="e.nombre" size="sm" />
            <div class="min-w-0 flex-1">
              <p class="truncate text-[13.5px] font-semibold text-text">{{ e.nombre }}</p>
              <p class="text-[11.5px] text-text-subtle">{{ thesisStatusMeta[e.etapa].etiqueta }}</p>
            </div>
            <UiBadge v-if="store.porRevisarDe(e.id)" tone="accent" size="sm">
              {{ store.porRevisarDe(e.id) }} por revisar
            </UiBadge>
          </div>
          <UiProgress :value="store.avanceDe(e.id)" size="xs" tone="accent" show-value />
        </li>
      </ul>

      <template #footer>
        <UiButton variant="secondary" size="sm" icon="users" to="/mis-estudiantes" class="max-sm:w-full">
          Ver todos
        </UiButton>
      </template>
    </UiCard>
    </div>
  </div>
</template>
