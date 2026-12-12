<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRoute } from 'vue-router'
import EntregaModal from '@/components/EntregaModal.vue'
import { useEstudianteStore } from '@/stores/estudiante'
import type { Tarea } from '@/models/estudiante.model'
import {
  UiAvatar,
  UiBadge,
  UiButton,
  UiCard,
  UiEmptyState,
  UiIcon,
  UiPageHeader,
  UiTabs,
  cn,
  formatDate,
  formatRelative,
  useToast,
  type Crumb,
  type TabItem,
  tareaEstadoMeta,
} from '@/ui'

const route = useRoute()
const store = useEstudianteStore()
const toast = useToast()

const tutor = computed(() => store.tutorPorId(String(route.params.id)))
const tareas = computed(() =>
  tutor.value
    ? [...store.tareasDeTutor(tutor.value.id)].sort(
        (a, b) => new Date(a.limite).getTime() - new Date(b.limite).getTime(),
      )
    : [],
)
const observaciones = computed(() =>
  tutor.value
    ? [...store.observacionesDeTutor(tutor.value.id)].sort(
        (a, b) => Number(a.resuelta) - Number(b.resuelta) || new Date(b.at).getTime() - new Date(a.at).getTime(),
      )
    : [],
)
const entregas = computed(() =>
  tareas.value
    .flatMap((t) => t.entregas.map((e) => ({ tarea: t, entrega: e })))
    .sort((a, b) => new Date(b.entrega.at).getTime() - new Date(a.entrega.at).getTime()),
)
const abiertas = computed(() => observaciones.value.filter((o) => !o.resuelta).length)

const crumbs = computed<Crumb[]>(() => [
  { label: 'Mis tutores', to: '/tutores', icon: 'users' },
  { label: tutor.value?.nombre ?? 'Tutor' },
])

type Seccion = 'tareas' | 'entregas' | 'observaciones'
const seccion = ref<Seccion>('tareas')

const tabs = computed<TabItem[]>(() => [
  { value: 'tareas', label: 'Tareas', count: tareas.value.length },
  { value: 'entregas', label: 'Entregas', count: entregas.value.length },
  { value: 'observaciones', label: 'Observaciones', count: abiertas.value },
])

function puedeEntregar(t: Tarea) {
  return t.estado === 'pendiente' || t.estado === 'observado'
}

const abierta = ref(false)
const objetivo = ref<Tarea | null>(null)

function abrirEntrega(t: Tarea) {
  objetivo.value = t
  abierta.value = true
}

function levantar(id: string) {
  store.resolverObservacion(id)
  toast.success('Observación marcada como levantada', { icon: 'check-circle' })
}
</script>

<template>
  <UiEmptyState
    v-if="!tutor"
    bordered
    icon="users"
    title="Tutor no encontrado"
    description="Vuelve a la lista para elegir uno de tus tutores."
  >
    <UiButton to="/tutores" variant="secondary" icon="arrow-left">Mis tutores</UiButton>
  </UiEmptyState>

  <div v-else class="flex flex-col gap-5 sm:gap-6">
    <UiPageHeader
      :title="tutor.nombre"
      :description="`${tutor.cargo} · ${tutor.area}`"
      icon="user-check"
      :breadcrumbs="crumbs"
    >
      <template #actions>
        <UiButton variant="secondary" icon="mail" :href="`mailto:${tutor.email}`" class="max-sm:w-full">
          Escribir
        </UiButton>
      </template>
    </UiPageHeader>

    <UiTabs v-model="seccion" :items="tabs" variant="segmented" size="sm" fill class="sm:w-fit" />

    <!-- ── Tareas ───────────────────────────────────────── -->
    <div v-if="seccion === 'tareas'" class="flex flex-col gap-3">
      <UiCard v-for="tarea in tareas" :key="tarea.id" class="min-w-0">
        <div class="flex items-start justify-between gap-2">
          <h2 class="min-w-0 text-[15px] font-semibold text-text">{{ tarea.titulo }}</h2>
          <UiBadge :tone="tareaEstadoMeta[tarea.estado].tone" :icon="tareaEstadoMeta[tarea.estado].icon" size="sm" class="shrink-0">
            {{ tareaEstadoMeta[tarea.estado].label }}
          </UiBadge>
        </div>
        <p class="mt-2 text-[13px] leading-relaxed text-text-muted">{{ tarea.descripcion }}</p>
        <p class="mt-3 flex items-center gap-2 text-[12.5px] text-text-subtle">
          <UiIcon name="clock" :size="14" />Límite {{ formatDate(tarea.limite) }} · {{ formatRelative(tarea.limite) }}
        </p>
        <template v-if="puedeEntregar(tarea)" #footer>
          <UiButton size="sm" icon="upload" class="max-sm:w-full" @click="abrirEntrega(tarea)">
            {{ tarea.estado === 'observado' ? 'Entregar corrección' : 'Entregar' }}
          </UiButton>
        </template>
      </UiCard>
      <UiEmptyState v-if="!tareas.length" bordered icon="clipboard-list" title="Sin tareas asignadas" />
    </div>

    <!-- ── Entregas ─────────────────────────────────────── -->
    <UiCard v-else-if="seccion === 'entregas'" title="Mis entregas a este tutor" icon="upload">
      <ul v-if="entregas.length" class="divide-y divide-border-subtle">
        <li v-for="{ tarea, entrega } in entregas" :key="entrega.id" class="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
          <span class="grid size-10 shrink-0 place-items-center rounded-lg bg-surface-3 text-text-muted">
            <UiIcon name="file-text" :size="17" />
          </span>
          <div class="min-w-0 flex-1">
            <p class="truncate text-[13.5px] font-medium text-text">{{ entrega.archivo }}</p>
            <p class="truncate text-[12px] text-text-subtle">{{ tarea.titulo }} · {{ formatDate(entrega.at) }}</p>
            <p v-if="entrega.comentario" class="mt-0.5 truncate text-[12px] text-text-muted">“{{ entrega.comentario }}”</p>
          </div>
        </li>
      </ul>
      <UiEmptyState v-else icon="inbox" title="Aún no entregas nada a este tutor" />
    </UiCard>

    <!-- ── Observaciones ────────────────────────────────── -->
    <div v-else class="flex flex-col gap-3">
      <div
        v-for="obs in observaciones"
        :key="obs.id"
        :class="
          cn(
            'rounded-2xl border p-4',
            obs.resuelta ? 'border-border bg-surface-2 opacity-70' : 'border-warning/30 bg-warning-soft/40',
          )
        "
      >
        <div class="flex items-start justify-between gap-2">
          <p class="min-w-0 text-[13px] font-semibold text-text">{{ store.tareaPorId(obs.tareaId)?.titulo }}</p>
          <UiBadge :tone="obs.resuelta ? 'success' : 'warning'" size="sm" class="shrink-0">
            {{ obs.resuelta ? 'Levantada' : 'Pendiente' }}
          </UiBadge>
        </div>
        <p class="mt-1.5 text-[13px] leading-relaxed text-text-muted">{{ obs.detalle }}</p>
        <div class="mt-3 flex items-center justify-between gap-2">
          <span class="flex items-center gap-2 text-[11.5px] text-text-subtle">
            <UiAvatar :name="tutor.nombre" size="xs" />{{ formatRelative(obs.at) }}
          </span>
          <UiButton v-if="!obs.resuelta" size="sm" variant="soft" icon="check" @click="levantar(obs.id)">
            Levantada
          </UiButton>
        </div>
      </div>
      <UiEmptyState v-if="!observaciones.length" bordered icon="check-circle" title="Sin observaciones" />
    </div>

    <EntregaModal v-model:open="abierta" :tarea="objetivo" />
  </div>
</template>
