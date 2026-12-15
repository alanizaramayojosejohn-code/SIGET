<script setup lang="ts">
import { computed, ref } from 'vue'
import { rutaAvance } from '@/composables/useLineaTiempoEstudiante'
import type { Estudiante } from '@/models/asesor.model'
import { documentoEtapaLabel, type AvanceApi, type EstadoRevisionAvance, type TipoDocumento } from '@/models/documento.model'
import type { Tarea } from '@/models/estudiante.model'
import { useAsesorStore } from '@/stores/asesor'
import { UiBadge, UiCard, UiEmptyState, UiIcon, UiTabs, cn, formatDate, formatRelative, type TabItem } from '@/ui'

/** Todos los avances de perfil y proyecto de un estudiante, libres y programados, y las tareas aún sin entrega. */
const props = defineProps<{ estudiante: Estudiante }>()

const store = useAsesorStore()

interface Fila {
  id: string
  /** Para ordenar: cuándo se subió el avance o, sin entrega, la fecha límite. */
  fecha: string
  tipo?: TipoDocumento
  avance?: AvanceApi
  /** Tarea a la que responde el avance o, sin entrega, la tarea que sigue vacía. */
  tarea?: Tarea
}

const filas = computed<Fila[]>(() => {
  const docs = store.documentosDe(props.estudiante.id)
  const lista: Fila[] = []
  for (const doc of [docs?.perfil, docs?.proyecto]) {
    if (!doc) continue
    for (const a of doc.avances) {
      lista.push({ id: a.id, fecha: a.subidoEn, tipo: doc.tipo, avance: a, tarea: store.tareaPorId(a.tareaId) })
    }
  }
  for (const { tarea } of store.asignacionesDe(props.estudiante.id)) {
    if (tarea.entregas.length === 0) lista.push({ id: `sin-${tarea.id}`, fecha: tarea.limite, tarea })
  }
  return lista.sort((a, b) => new Date(b.fecha).getTime() - new Date(a.fecha).getTime())
})

// ── Filtro por origen ────────────────────────────────────────

type Origen = 'todos' | 'libres' | 'programados'
const origen = ref<Origen>('todos')

const visibles = computed(() =>
  filas.value.filter((f) => {
    if (origen.value === 'todos') return true
    // Las tareas sin entrega son programadas por definición.
    const libre = f.avance?.origen === 'libre'
    return origen.value === 'libres' ? libre : !libre
  }),
)

const tabs = computed<TabItem[]>(() => [
  { value: 'todos', label: 'Todos', count: filas.value.length },
  { value: 'libres', label: 'Libres', count: filas.value.filter((f) => f.avance?.origen === 'libre').length },
  { value: 'programados', label: 'Programados', count: filas.value.filter((f) => f.avance?.origen !== 'libre').length },
])

// ── Presentación ─────────────────────────────────────────────

const revision: Record<EstadoRevisionAvance, { label: string; tone: 'info' | 'success' | 'warning' }> = {
  pendiente: { label: 'Por revisar', tone: 'info' },
  revisado: { label: 'Revisado', tone: 'success' },
  observado: { label: 'Observado', tone: 'warning' },
}

/** «Libre» o la tarea a la que responde. */
const origenDe = (f: Fila) => (f.avance?.origen === 'programada' ? `Tarea: ${f.tarea?.titulo ?? 'entrega programada'}` : 'Libre')
</script>

<template>
  <div class="flex flex-col gap-4">
    <UiTabs v-model="origen" :items="tabs" variant="pills" size="sm" />

    <UiCard v-if="visibles.length" padding="none">
      <ul class="divide-y divide-border">
        <li v-for="f in visibles" :key="f.id">
          <!-- Avance subido: abre su revisión -->
          <RouterLink
            v-if="f.avance && f.tipo"
            :to="rutaAvance(estudiante.id, f.avance.id)"
            class="flex flex-col gap-2 px-4 py-3 transition-colors hover:bg-surface-2 sm:flex-row sm:items-center sm:gap-4"
          >
            <UiIcon name="file-text" :size="18" class="hidden shrink-0 text-text-subtle sm:block" />
            <div class="min-w-0 flex-1">
              <p class="truncate text-[13.5px] font-medium text-text">
                {{ documentoEtapaLabel[f.tipo] }} · v{{ f.avance.version }}
                <span class="font-normal text-text-subtle">· {{ f.avance.nombreOriginal }}</span>
              </p>
              <p class="truncate text-[12px] text-text-subtle">
                {{ origenDe(f) }}
                <template v-if="f.tarea"> · Límite {{ formatDate(f.tarea.limite) }}</template>
                · {{ formatRelative(f.avance.subidoEn) }}
              </p>
            </div>
            <div class="flex flex-wrap items-center gap-1.5 sm:justify-end">
              <UiBadge :tone="revision[f.avance.estadoRevision].tone" size="sm">{{ revision[f.avance.estadoRevision].label }}</UiBadge>
              <UiBadge v-if="f.avance.observacionesAbiertas" tone="danger" size="sm" icon="message-square">
                {{ f.avance.observacionesAbiertas }} abierta{{ f.avance.observacionesAbiertas === 1 ? '' : 's' }}
              </UiBadge>
              <UiBadge v-if="f.avance.versionEnviada" tone="neutral" size="sm" icon="send">Enviado v{{ f.avance.versionEnviada }}</UiBadge>
            </div>
          </RouterLink>

          <!-- Tarea programada que aún no tiene avance -->
          <div v-else-if="f.tarea" class="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:gap-4">
            <UiIcon name="clock" :size="18" class="hidden shrink-0 text-text-subtle sm:block" />
            <div class="min-w-0 flex-1">
              <p class="truncate text-[13.5px] font-medium text-text">Tarea: {{ f.tarea.titulo }}</p>
              <p :class="cn('truncate text-[12px]', store.estaVencida(f.tarea) ? 'text-danger' : 'text-text-subtle')">
                {{ store.estaVencida(f.tarea) ? 'Venció' : 'Límite' }} {{ formatDate(f.tarea.limite) }} · {{ formatRelative(f.tarea.limite) }}
              </p>
            </div>
            <UiBadge :tone="store.estaVencida(f.tarea) ? 'danger' : 'neutral'" size="sm">Sin entrega</UiBadge>
          </div>
        </li>
      </ul>
    </UiCard>

    <UiEmptyState
      v-else
      bordered
      icon="history"
      title="Sin avances"
      :description="origen === 'todos' ? 'Cuando el estudiante suba un avance aparecerá aquí.' : 'No hay avances de este tipo.'"
    />
  </div>
</template>
