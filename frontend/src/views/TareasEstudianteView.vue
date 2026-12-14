<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { storeToRefs } from 'pinia'
import AvanceDetalleModal from '@/components/avances/AvanceDetalleModal.vue'
import EnviarAvanceModal from '@/components/avances/EnviarAvanceModal.vue'
import { documentoEtapaLabel, type AvanceApi } from '@/models/documento.model'
import { useDocumentosStore } from '@/stores/documentos'
import { useEstudianteStore } from '@/stores/estudiante'
import {
  UiAlert,
  UiBadge,
  UiButton,
  UiEmptyState,
  UiIcon,
  UiPageHeader,
  UiSkeleton,
  UiTabs,
  formatBytes,
  formatDate,
  formatRelative,
  type TabItem,
} from '@/ui'

const store = useEstudianteStore()
const docs = useDocumentosStore()
const { tareas } = storeToRefs(store)

onMounted(() => {
  if (store.tesis && !docs.documentos) void docs.cargar(store.tesis.id)
})

type Filtro = 'todos' | 'programada' | 'libre'
const filtro = ref<Filtro>('todos')

/** Todos los avances del perfil y del proyecto, el más reciente primero. */
const avances = computed(() =>
  [docs.perfil, docs.proyecto]
    .flatMap((doc) => (doc ? doc.avances.map((a) => ({ ...a, etapa: documentoEtapaLabel[doc.tipo] })) : []))
    .sort((a, b) => new Date(b.uploadedAt).getTime() - new Date(a.uploadedAt).getTime()),
)

/** Entregas que el tutor programó y todavía no tienen avance. */
const porEntregar = computed(() =>
  tareas.value
    .filter((t) => t.estado === 'pendiente')
    .sort((a, b) => new Date(a.limite).getTime() - new Date(b.limite).getTime()),
)
const mostrarPorEntregar = computed(() => filtro.value !== 'libre')

const tabs = computed<TabItem[]>(() => [
  { value: 'todos', label: 'Todos', count: avances.value.length + porEntregar.value.length },
  {
    value: 'programada',
    label: 'Programados',
    count: avances.value.filter((a) => a.origen === 'programada').length + porEntregar.value.length,
  },
  { value: 'libre', label: 'Libres', count: avances.value.filter((a) => a.origen === 'libre').length },
])

const visibles = computed(() =>
  filtro.value === 'todos' ? avances.value : avances.value.filter((a) => a.origen === filtro.value),
)

const tituloDeTarea = (id: string | null) => (id ? tareas.value.find((t) => t.id === id)?.titulo : undefined)

const cargando = computed(() => docs.cargando && !docs.documentos)
const puedeEnviar = computed(() => !!store.tesis && docs.etapaActiva !== null)

const enviando = ref(false)
const tareaInicial = ref<string | null>(null)

function enviarAvance(tareaId: string | null = null) {
  tareaInicial.value = tareaId
  enviando.value = true
}
const abierto = ref(false)
const seleccionado = ref<AvanceApi | null>(null)

function abrir(avance: AvanceApi) {
  seleccionado.value = avance
  abierto.value = true
}

/** Con el documento refrescado, el modal abierto muestra la versión más reciente del avance. */
const seleccionadoActual = computed(
  () => avances.value.find((a) => a.id === seleccionado.value?.id) ?? seleccionado.value,
)
</script>

<template>
  <div class="flex flex-col gap-5 sm:gap-6">
    <UiPageHeader
      title="Avances"
      description="Tus avances programados por el tutor y los que subes por tu cuenta. Ábrelos para ver sus observaciones."
      icon="clipboard-list"
    >
      <template #actions>
        <UiButton icon="upload" :disabled="!puedeEnviar" @click="enviarAvance()">Enviar avance</UiButton>
      </template>
    </UiPageHeader>

    <UiTabs v-model="filtro" :items="tabs" variant="segmented" fill class="sm:w-fit" />

    <UiAlert v-if="docs.error" tone="danger" title="No pudimos cargar tus avances">
      {{ docs.error }}
      <button type="button" class="ml-1 font-medium underline" @click="store.tesis && docs.cargar(store.tesis.id)">
        Reintentar
      </button>
    </UiAlert>

    <div v-else-if="cargando" class="flex flex-col gap-px overflow-hidden rounded-2xl border border-border">
      <UiSkeleton v-for="n in 4" :key="n" class="h-[72px] rounded-none" />
    </div>

    <ul
      v-else-if="visibles.length || (mostrarPorEntregar && porEntregar.length)"
      class="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-surface"
    >
      <li v-for="t in mostrarPorEntregar ? porEntregar : []" :key="`t-${t.id}`">
        <button
          type="button"
          class="group flex w-full items-center gap-3.5 px-4 py-3.5 text-left transition-colors hover:bg-surface-2 focus-visible:bg-surface-2 focus-visible:outline-none sm:gap-4 sm:px-5"
          @click="enviarAvance(t.id)"
        >
          <span class="grid size-10 shrink-0 place-items-center rounded-full bg-accent-soft text-accent">
            <UiIcon name="clipboard-list" :size="18" />
          </span>
          <div class="min-w-0 flex-1">
            <p class="truncate text-[14.5px] font-semibold text-text group-hover:text-accent">{{ t.titulo }}</p>
            <p class="mt-0.5 truncate text-[12.5px] text-text-muted">
              {{ store.tutorPorId(t.tutorId)?.nombre }}
              <span class="text-text-subtle">· entrega {{ formatDate(t.limite, { year: undefined }) }}</span>
            </p>
          </div>
          <UiBadge tone="info" size="sm">Programado</UiBadge>
          <div class="hidden w-36 shrink-0 justify-end sm:flex">
            <UiBadge tone="warning" size="sm" icon="upload">Por entregar</UiBadge>
          </div>
          <UiIcon name="chevron-right" :size="16" class="shrink-0 text-text-subtle" />
        </button>
      </li>
      <li v-for="a in visibles" :key="a.id">
        <button
          type="button"
          class="group flex w-full items-center gap-3.5 px-4 py-3.5 text-left transition-colors hover:bg-surface-2 focus-visible:bg-surface-2 focus-visible:outline-none sm:gap-4 sm:px-5"
          @click="abrir(a)"
        >
          <span class="grid size-10 shrink-0 place-items-center rounded-full bg-surface-3 text-text-muted">
            <UiIcon name="file-text" :size="18" />
          </span>
          <div class="min-w-0 flex-1">
            <p class="truncate text-[14.5px] font-semibold text-text group-hover:text-accent">{{ a.originalName }}</p>
            <p class="mt-0.5 truncate text-[12.5px] text-text-muted">
              {{ a.etapa }} · v{{ a.version }} · {{ formatBytes(a.sizeBytes) }}
              <span class="text-text-subtle">· {{ formatRelative(a.uploadedAt) }}</span>
            </p>
          </div>
          <div class="flex shrink-0 flex-col items-end gap-1.5">
            <UiBadge :tone="a.origen === 'programada' ? 'info' : 'neutral'" size="sm">
              {{ a.origen === 'programada' ? 'Programado' : 'Libre' }}
            </UiBadge>
            <p v-if="tituloDeTarea(a.taskId)" class="hidden max-w-48 truncate text-[12px] text-text-subtle sm:block">
              {{ tituloDeTarea(a.taskId) }}
            </p>
          </div>
          <div class="hidden w-36 shrink-0 justify-end sm:flex">
            <UiBadge v-if="a.sentVersion" tone="info" size="sm" icon="send">Enviado</UiBadge>
            <UiBadge v-else-if="a.reviewStatus === 'revisado'" tone="success" size="sm" icon="check-circle">Aprobado</UiBadge>
            <UiBadge v-else-if="a.reviewStatus === 'observado'" tone="warning" size="sm" icon="alert-triangle">
              Con observaciones
            </UiBadge>
            <UiBadge v-else tone="neutral" size="sm" icon="clock">En revisión</UiBadge>
          </div>
          <UiIcon
            name="chevron-right"
            :size="16"
            class="shrink-0 text-text-subtle transition-transform group-hover:translate-x-0.5"
          />
        </button>
      </li>
    </ul>

    <UiEmptyState
      v-else
      bordered
      icon="inbox"
      title="Nada por aquí"
      :description="avances.length ? 'No hay avances de este tipo.' : 'Aún no envías avances. Usa «Enviar avance» para subir el primero.'"
    />

    <EnviarAvanceModal v-model:open="enviando" :tarea-inicial="tareaInicial" />
    <AvanceDetalleModal v-model:open="abierto" :avance="seleccionadoActual" />
  </div>
</template>
