<script setup lang="ts">
import { ESTADOS_SUBIDA_INFORME } from '@/models/tesis.mapper'
import { computed } from 'vue'
import { storeToRefs } from 'pinia'
import { useAuthStore } from '@/stores/auth'
import { useEstudianteStore } from '@/stores/estudiante'
import {
  UiAlert,
  UiBadge,
  UiButton,
  UiCard,
  UiEmptyState,
  UiIcon,
  UiPageHeader,
  UiDonutChart,
  UiStatCard,
  UiStatusBadge,
  cn,
  formatDate,
  formatRelative,
  type ChartDatum,
  eventoTipoMeta,
  tareaEstadoMeta,
} from '@/ui'

const auth = useAuthStore()
const store = useEstudianteStore()
const { tareas, pendientes, entregadas, observacionesAbiertas, proximosEventos, avance, tesis } =
  storeToRefs(store)

/** Se puede subir el informe final en esta etapa y aún no hay ninguna versión. */
const informePendiente = computed(
  () => !!tesis.value && ESTADOS_SUBIDA_INFORME.includes(tesis.value.estado) && !tesis.value.informe,
)

const firstName = computed(() => auth.user?.name.split(' ')[0] ?? '')
const eventos = computed(() => proximosEventos.value.slice(0, 5))
/** Mis tareas por estado: de un vistazo, cuánto falta y cuánto ya está aprobado. */
const porEstado = computed<ChartDatum[]>(() => {
  const count = (estado: string) => tareas.value.filter((t) => t.estado === estado).length
  return [
    { key: 'pendiente', label: 'Por entregar', value: count('pendiente'), color: 'pending', icon: 'clock' },
    { key: 'entregado', label: 'En revisión', value: count('entregado'), color: 'progress', icon: 'send' },
    { key: 'observado', label: 'Con observaciones', value: count('observado'), color: 'warning', icon: 'alert-triangle' },
    { key: 'aprobado', label: 'Aprobadas', value: count('aprobado'), color: 'good', icon: 'check-circle' },
  ]
})

const recientes = computed(() =>
  entregadas.value
    .map((t) => ({ tarea: t, entrega: t.entregas[t.entregas.length - 1] }))
    .filter((x) => x.entrega)
    .sort((a, b) => new Date(b.entrega!.at).getTime() - new Date(a.entrega!.at).getTime()),
)

/** Una tarea es urgente si vence en menos de 3 días. */
function urgente(limite: string): boolean {
  return new Date(limite).getTime() - Date.now() < 3 * 86_400_000
}

const urgentes = computed(() => pendientes.value.filter((t) => urgente(t.limite)))

const dayFmt = (iso: string) => new Date(iso).getDate()
const monthFmt = (iso: string) =>
  new Intl.DateTimeFormat('es-PE', { month: 'short' }).format(new Date(iso)).replace('.', '')
const timeFmt = (iso: string) =>
  new Intl.DateTimeFormat('es-PE', { hour: '2-digit', minute: '2-digit' }).format(new Date(iso))
</script>

<template>
  <div class="flex flex-col gap-5 sm:gap-6">
    <UiPageHeader
      :title="`Hola, ${firstName}`"
      description="Esto es lo que necesitas hacer ahora y lo que viene en tu cronograma."
      icon="graduation-cap"
    >
      <template #meta>
        <UiBadge v-if="tesis?.periodo" tone="primary" icon="calendar">Periodo {{ tesis.periodo }}</UiBadge>
        <UiStatusBadge v-if="tesis" :status="tesis.estado" with-icon />
      </template>
      <template #actions>
        <UiButton
          v-if="tesis"
          variant="secondary"
          icon="file-text"
          :to="{ name: 'documentos-etapa', params: { id: tesis.id } }"
        >
          Documentos de etapa
        </UiButton>
      </template>
    </UiPageHeader>

    <UiAlert
      v-if="urgentes.length"
      tone="warning"
      icon="alert-triangle"
      :title="`${urgentes.length} entrega${urgentes.length === 1 ? '' : 's'} por vencer`"
    >
      {{ urgentes[0].titulo }} vence {{ formatRelative(urgentes[0].limite) }}.
    </UiAlert>

    <UiAlert v-if="informePendiente" tone="info" icon="file-text" title="Ya puedes subir tu informe final">
      Tu tesis está en desarrollo. El jurado evaluará la última versión que envíes.
      <RouterLink to="/informe-final" class="ml-1 font-medium underline">Subir informe</RouterLink>
    </UiAlert>

    <!-- ── Indicadores ──────────────────────────────────── -->
    <section class="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
      <UiStatCard label="Pendientes" :value="pendientes.length" icon="clock" tone="warning" hint="Por hacer" />
      <UiStatCard label="Enviadas" :value="entregadas.length" icon="send" tone="accent" hint="Entregas" />
      <UiStatCard
        label="Observadas"
        :value="observacionesAbiertas.length"
        icon="message-square"
        :tone="observacionesAbiertas.length ? 'danger' : 'success'"
        hint="Abiertas"
      />
      <UiStatCard label="Avance" :value="`${avance}%`" icon="trending-up" tone="primary" hint="Aprobado" />
    </section>

    <div class="grid items-start gap-5 lg:grid-cols-5">
      <!-- ── Pendientes ─────────────────────────────────── -->
      <UiCard
        class="min-w-0 lg:col-span-3"
        title="Mis pendientes"
        description="Ordenados por fecha límite."
        icon="list-checks"
      >
        <ul v-if="pendientes.length" class="flex flex-col gap-2.5">
          <li
            v-for="tarea in pendientes"
            :key="tarea.id"
            :class="
              cn(
                'flex flex-col gap-2 rounded-xl border p-3.5',
                urgente(tarea.limite) ? 'border-warning/40 bg-warning-soft/40' : 'border-border bg-surface-2',
              )
            "
          >
            <div class="flex items-start justify-between gap-2">
              <p class="min-w-0 text-[14px] font-semibold text-text">{{ tarea.titulo }}</p>
              <UiBadge :tone="tareaEstadoMeta[tarea.estado].tone" size="sm" class="shrink-0">
                {{ tareaEstadoMeta[tarea.estado].label }}
              </UiBadge>
            </div>
            <p class="flex flex-wrap items-center gap-x-3 gap-y-1 text-[12.5px] text-text-muted">
              <span class="inline-flex items-center gap-1.5">
                <UiIcon name="user-check" :size="13" />{{ store.tutorPorId(tarea.tutorId)?.nombre }}
              </span>
              <span class="inline-flex items-center gap-1.5">
                <UiIcon name="clock" :size="13" />Vence {{ formatRelative(tarea.limite) }}
              </span>
            </p>
          </li>
        </ul>
        <UiEmptyState
          v-else
          icon="check-circle"
          title="Todo al día"
          description="No tienes entregas pendientes por ahora."
        />

        <template #footer>
          <UiButton variant="secondary" size="sm" icon="clipboard-list" to="/tareas" class="max-sm:w-full">
            Ver todas mis tareas
          </UiButton>
        </template>
      </UiCard>

      <!-- ── Próximos eventos ───────────────────────────── -->
      <UiCard class="min-w-0 lg:col-span-2" title="Próximos eventos" description="De tu cronograma." icon="calendar">
        <ul v-if="eventos.length" class="flex flex-col gap-3">
          <li v-for="evento in eventos" :key="evento.id" class="flex items-center gap-3">
            <div
              class="grid size-12 shrink-0 place-items-center rounded-xl bg-primary-soft leading-none text-primary-soft-fg"
            >
              <span class="text-[17px] font-bold">{{ dayFmt(evento.at) }}</span>
              <span class="text-[10px] font-semibold uppercase">{{ monthFmt(evento.at) }}</span>
            </div>
            <div class="min-w-0 flex-1">
              <p class="truncate text-[13.5px] font-medium text-text">{{ evento.titulo }}</p>
              <p class="truncate text-[12px] text-text-subtle">
                {{ evento.detalle }} · {{ timeFmt(evento.at) }}
              </p>
            </div>
            <UiBadge :tone="eventoTipoMeta[evento.tipo].tone" :icon="eventoTipoMeta[evento.tipo].icon" size="sm" class="hidden sm:inline-flex">
              {{ eventoTipoMeta[evento.tipo].label }}
            </UiBadge>
          </li>
        </ul>
        <UiEmptyState v-else icon="calendar" title="Sin eventos próximos" />

        <template #footer>
          <UiButton variant="secondary" size="sm" icon="calendar" to="/agenda" class="max-sm:w-full">
            Ver agenda
          </UiButton>
        </template>
      </UiCard>
    </div>

    <!-- ── Mis entregas ───────────────────────────────── -->
    <div class="grid items-start gap-5 lg:grid-cols-5">
    <UiCard class="min-w-0 lg:col-span-2" title="Mis tareas" :description="`${avance}% aprobadas`" icon="bar-chart">
      <UiDonutChart :items="porEstado" label="Mis tareas por estado" center-label="Tareas" :size="152" />
    </UiCard>

    <UiCard class="min-w-0 lg:col-span-3" title="Mis entregas" description="Lo último que enviaste a tus tutores." icon="upload">
      <ul v-if="recientes.length" class="divide-y divide-border-subtle">
        <li v-for="{ tarea, entrega } in recientes" :key="entrega!.id" class="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
          <span class="grid size-10 shrink-0 place-items-center rounded-lg bg-surface-3 text-text-muted">
            <UiIcon name="file-text" :size="17" />
          </span>
          <div class="min-w-0 flex-1">
            <p class="truncate text-[13.5px] font-medium text-text">{{ tarea.titulo }}</p>
            <p class="truncate text-[12px] text-text-subtle">
              {{ entrega!.archivo }} · {{ formatDate(entrega!.at) }}
            </p>
          </div>
          <UiBadge :tone="tareaEstadoMeta[tarea.estado].tone" size="sm">
            {{ tareaEstadoMeta[tarea.estado].label }}
          </UiBadge>
        </li>
      </ul>
      <UiEmptyState v-else icon="inbox" title="Aún no has enviado entregas" />
    </UiCard>
    </div>
  </div>
</template>
