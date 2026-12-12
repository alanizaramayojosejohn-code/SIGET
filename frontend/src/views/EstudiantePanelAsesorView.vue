<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRoute } from 'vue-router'
import RevisionModal from '@/components/RevisionModal.vue'
import { useAsesorStore } from '@/stores/asesor'
import type { Asignacion } from '@/models/asesor.model'
import {
  UiAvatar,
  UiBadge,
  UiButton,
  UiCard,
  UiEmptyState,
  UiIcon,
  UiPageHeader,
  UiProgress,
  UiStatusBadge,
  UiTabs,
  cn,
  formatDate,
  formatRelative,
  type Crumb,
  type TabItem,
  tareaEstadoMeta,
} from '@/ui'

const route = useRoute()
const store = useAsesorStore()

const estudiante = computed(() => store.estudiantePorId(String(route.params.id)))
const asignaciones = computed(() =>
  estudiante.value
    ? [...store.asignacionesDe(estudiante.value.id)].sort(
        (a, b) => new Date(a.tarea.limite).getTime() - new Date(b.tarea.limite).getTime(),
      )
    : [],
)
const versiones = computed(() =>
  asignaciones.value
    .flatMap((a) => a.tarea.entregas.map((entrega, i) => ({ tarea: a.tarea, entrega, version: i + 1 })))
    .sort((a, b) => new Date(b.entrega.at).getTime() - new Date(a.entrega.at).getTime()),
)
const observaciones = computed(() => (estudiante.value ? store.observacionesDe(estudiante.value.id) : []))
const abiertas = computed(() => observaciones.value.filter((o) => !o.resuelta).length)

const crumbs = computed<Crumb[]>(() => [
  { label: 'Mis estudiantes', to: '/mis-estudiantes', icon: 'users' },
  { label: estudiante.value?.nombre ?? 'Estudiante' },
])

type Seccion = 'entregas' | 'versiones' | 'observaciones'
const seccion = ref<Seccion>('entregas')

const tabs = computed<TabItem[]>(() => [
  { value: 'entregas', label: 'Entregas', count: asignaciones.value.length },
  { value: 'versiones', label: 'Versiones', count: versiones.value.length },
  { value: 'observaciones', label: 'Observ.', count: observaciones.value.length },
])

const abierto = ref(false)
const objetivo = ref<Asignacion | null>(null)

function revisar(a: Asignacion) {
  objetivo.value = a
  abierto.value = true
}

function vencida(estado: string, limite: string) {
  return (estado === 'pendiente' || estado === 'observado') && new Date(limite).getTime() < Date.now()
}
</script>

<template>
  <UiEmptyState
    v-if="!estudiante"
    bordered
    icon="users"
    title="Estudiante no encontrado"
    description="Vuelve a la lista para elegir uno de tus estudiantes."
  >
    <UiButton to="/mis-estudiantes" variant="secondary" icon="arrow-left">Mis estudiantes</UiButton>
  </UiEmptyState>

  <div v-else class="flex flex-col gap-5 sm:gap-6">
    <UiPageHeader
      :title="estudiante.nombre"
      :description="`Código ${estudiante.codigo}`"
      icon="graduation-cap"
      :breadcrumbs="crumbs"
    >
      <template #meta>
        <UiStatusBadge :status="estudiante.etapa" size="sm" />
        <UiBadge v-if="abiertas" tone="warning" icon="message-square">{{ abiertas }} observaciones abiertas</UiBadge>
      </template>
    </UiPageHeader>

    <UiCard title="Tesis" icon="book-open">
      <p class="text-[14px] leading-relaxed text-text">{{ estudiante.tesis }}</p>
      <div class="mt-4">
        <UiProgress :value="store.avanceDe(estudiante.id)" size="sm" tone="accent" label="Avance (entregas aprobadas)" show-value />
      </div>
    </UiCard>

    <UiTabs v-model="seccion" :items="tabs" variant="segmented" size="sm" fill class="sm:w-fit" />

    <!-- ── Entregas ─────────────────────────────────────── -->
    <ul v-if="seccion === 'entregas'" class="flex flex-col gap-3">
      <li v-for="a in asignaciones" :key="a.tarea.id">
        <UiCard>
          <div class="flex items-start justify-between gap-2">
            <h2 class="min-w-0 text-[15px] font-semibold text-text">{{ a.tarea.titulo }}</h2>
            <UiBadge :tone="tareaEstadoMeta[a.tarea.estado].tone" :icon="tareaEstadoMeta[a.tarea.estado].icon" size="sm" class="shrink-0">
              {{ tareaEstadoMeta[a.tarea.estado].label }}
            </UiBadge>
          </div>
          <p
            :class="cn('mt-3 flex items-center gap-2 text-[12.5px]', vencida(a.tarea.estado, a.tarea.limite) ? 'text-danger' : 'text-text-subtle')"
          >
            <UiIcon name="clock" :size="14" />
            {{ vencida(a.tarea.estado, a.tarea.limite) ? 'Venció' : 'Límite' }} {{ formatDate(a.tarea.limite) }}
          </p>
          <p v-if="store.ultimaEntrega(a.tarea)" class="mt-1.5 flex items-center gap-2 text-[12.5px] text-text-muted">
            <UiIcon name="paperclip" :size="14" />
            <span class="truncate">{{ store.ultimaEntrega(a.tarea).archivo }}</span>
          </p>
          <template v-if="a.tarea.estado === 'entregado'" #footer>
            <UiButton size="sm" icon="file-check" class="max-sm:w-full" @click="revisar(a)">Revisar</UiButton>
          </template>
        </UiCard>
      </li>
      <UiEmptyState v-if="!asignaciones.length" bordered icon="clipboard-list" title="Sin entregas asignadas" />
    </ul>

    <!-- ── Versiones ────────────────────────────────────── -->
    <UiCard v-else-if="seccion === 'versiones'" title="Historial de versiones" icon="history">
      <ul v-if="versiones.length" class="divide-y divide-border-subtle">
        <li v-for="v in versiones" :key="v.entrega.id" class="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
          <span class="grid size-10 shrink-0 place-items-center rounded-lg bg-surface-3 text-text-muted">
            <UiIcon name="file-text" :size="17" />
          </span>
          <div class="min-w-0 flex-1">
            <p class="truncate text-[13.5px] font-medium text-text">{{ v.entrega.archivo }}</p>
            <p class="truncate text-[12px] text-text-subtle">
              {{ v.tarea.titulo }} · versión {{ v.version }} · {{ formatDate(v.entrega.at) }}
            </p>
            <p v-if="v.entrega.comentario" class="mt-0.5 text-[12px] text-text-muted">“{{ v.entrega.comentario }}”</p>
          </div>
        </li>
      </ul>
      <UiEmptyState v-else icon="inbox" title="Aún no hay versiones entregadas" />
    </UiCard>

    <!-- ── Observaciones ────────────────────────────────── -->
    <div v-else class="flex flex-col gap-3">
      <div
        v-for="obs in observaciones"
        :key="obs.id"
        :class="cn('rounded-2xl border p-4', obs.resuelta ? 'border-border bg-surface-2 opacity-70' : 'border-warning/30 bg-warning-soft/40')"
      >
        <div class="flex items-start justify-between gap-2">
          <p class="min-w-0 text-[13px] font-semibold text-text">
            {{ asignaciones.find((a) => a.tarea.id === obs.tareaId)?.tarea.titulo }}
          </p>
          <UiBadge :tone="obs.resuelta ? 'success' : 'warning'" size="sm" class="shrink-0">
            {{ obs.resuelta ? 'Levantada' : 'Pendiente' }}
          </UiBadge>
        </div>
        <p class="mt-1.5 text-[13px] leading-relaxed text-text-muted">{{ obs.detalle }}</p>
        <p class="mt-2 flex items-center gap-2 text-[11.5px] text-text-subtle">
          <UiAvatar v-if="obs.autorNombre" :name="obs.autorNombre" size="xs" />{{ formatRelative(obs.at) }}
        </p>
      </div>
      <UiEmptyState v-if="!observaciones.length" bordered icon="check-circle" title="Sin observaciones registradas" />
    </div>

    <RevisionModal v-model:open="abierto" :asignacion="objetivo" />
  </div>
</template>
