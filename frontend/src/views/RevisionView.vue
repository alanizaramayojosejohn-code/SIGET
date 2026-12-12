<script setup lang="ts">
import { computed, ref } from 'vue'
import { storeToRefs } from 'pinia'
import RevisionModal from '@/components/RevisionModal.vue'
import { useAsesorStore } from '@/stores/asesor'
import type { Asignacion } from '@/models/asesor.model'
import { UiAvatar, UiBadge, UiButton, UiCard, UiEmptyState, UiIcon, UiPageHeader, UiTabs, formatRelative, type TabItem,
  tareaEstadoMeta,
} from '@/ui'

const store = useAsesorStore()
const { porRevisar, revisadas } = storeToRefs(store)

const vista = ref<'pendientes' | 'revisadas'>('pendientes')
const tabs = computed<TabItem[]>(() => [
  { value: 'pendientes', label: 'Por revisar', count: porRevisar.value.length },
  { value: 'revisadas', label: 'Revisadas', count: revisadas.value.length },
])
const lista = computed(() => (vista.value === 'pendientes' ? porRevisar.value : revisadas.value))

const abierto = ref(false)
const objetivo = ref<Asignacion | null>(null)

function revisar(a: Asignacion) {
  objetivo.value = a
  abierto.value = true
}
</script>

<template>
  <div class="flex flex-col gap-5 sm:gap-6">
    <UiPageHeader
      title="Revisión"
      description="Entregas de tus estudiantes: apruébalas o devuélvelas con observaciones."
      icon="inbox"
    />

    <UiTabs v-model="vista" :items="tabs" variant="segmented" fill class="sm:w-fit" />

    <ul v-if="lista.length" class="grid gap-3 md:grid-cols-2">
      <li v-for="a in lista" :key="a.tarea.id" class="min-w-0">
        <UiCard class="h-full">
          <div class="flex items-start justify-between gap-2">
            <h2 class="min-w-0 text-[15px] font-semibold text-text">{{ a.tarea.titulo }}</h2>
            <UiBadge :tone="tareaEstadoMeta[a.tarea.estado].tone" size="sm" class="shrink-0">
              {{ tareaEstadoMeta[a.tarea.estado].label }}
            </UiBadge>
          </div>

          <div class="mt-3 flex items-center gap-2.5">
            <UiAvatar :name="store.estudiantePorId(a.estudianteId)?.nombre" size="sm" />
            <p class="min-w-0 truncate text-[13px] text-text">{{ store.estudiantePorId(a.estudianteId)?.nombre }}</p>
          </div>

          <p class="mt-3 flex items-center gap-2 text-[12.5px] text-text-muted">
            <UiIcon name="paperclip" :size="14" />
            <span class="truncate">{{ store.ultimaEntrega(a.tarea).archivo }}</span>
          </p>
          <p class="mt-1 text-[12px] text-text-subtle">Enviado {{ formatRelative(store.ultimaEntrega(a.tarea).at) }}</p>

          <template v-if="a.tarea.estado === 'entregado'" #footer>
            <UiButton icon="file-check" class="max-sm:w-full" @click="revisar(a)">Revisar</UiButton>
          </template>
        </UiCard>
      </li>
    </ul>
    <UiEmptyState
      v-else
      bordered
      icon="check-circle"
      :title="vista === 'pendientes' ? 'Todo revisado' : 'Aún no revisas entregas'"
      :description="vista === 'pendientes' ? 'No hay entregas esperando tu revisión.' : undefined"
    />

    <RevisionModal v-model:open="abierto" :asignacion="objetivo" />
  </div>
</template>
