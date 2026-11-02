<script setup lang="ts">
import { computed, ref } from 'vue'
import { storeToRefs } from 'pinia'
import { tareaEstadoMeta, useEstudianteStore, type Tarea, type TareaEstado } from '@/stores/estudiante'
import {
  UiAvatar,
  UiBadge,
  UiButton,
  UiCard,
  UiEmptyState,
  UiFileDrop,
  UiIcon,
  UiModal,
  UiPageHeader,
  UiTabs,
  UiTextarea,
  cn,
  formatDate,
  formatRelative,
  useToast,
  type TabItem,
} from '@/ui'

const toast = useToast()
const store = useEstudianteStore()
const { tareas } = storeToRefs(store)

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

const visibles = computed(() =>
  tareas.value
    .filter(matchers[filtro.value])
    .sort((a, b) => new Date(a.limite).getTime() - new Date(b.limite).getTime()),
)

function vencida(t: Tarea): boolean {
  return (t.estado === 'pendiente' || t.estado === 'observado') && new Date(t.limite).getTime() < Date.now()
}

function puedeEntregar(estado: TareaEstado): boolean {
  return estado === 'pendiente' || estado === 'observado'
}

// ── Modal: entregar ──────────────────────────────────────────

const abierta = ref(false)
const objetivo = ref<Tarea | null>(null)
const archivos = ref<File[]>([])
const comentario = ref('')

function abrirEntrega(tarea: Tarea) {
  objetivo.value = tarea
  archivos.value = []
  comentario.value = ''
  abierta.value = true
}

function enviar() {
  if (!objetivo.value || !archivos.value.length) return
  store.entregar(objetivo.value.id, archivos.value[0].name, comentario.value.trim())
  toast.success('Entrega enviada', { description: objetivo.value.titulo, icon: 'check-circle' })
  abierta.value = false
}
</script>

<template>
  <div class="flex flex-col gap-5 sm:gap-6">
    <UiPageHeader
      title="Mis tareas"
      description="Entregas que tus tutores registraron para ti, con su fecha límite."
      icon="clipboard-list"
    />

    <UiTabs v-model="filtro" :items="tabs" variant="segmented" fill class="sm:w-fit" />

    <ul v-if="visibles.length" class="grid gap-4 md:grid-cols-2">
      <li v-for="tarea in visibles" :key="tarea.id" class="min-w-0">
        <UiCard class="h-full">
          <div class="flex items-start justify-between gap-2">
            <h2 class="min-w-0 text-[15px] font-semibold text-text">{{ tarea.titulo }}</h2>
            <UiBadge :tone="tareaEstadoMeta[tarea.estado].tone" :icon="tareaEstadoMeta[tarea.estado].icon" size="sm" class="shrink-0">
              {{ tareaEstadoMeta[tarea.estado].label }}
            </UiBadge>
          </div>

          <p class="mt-2 text-[13px] leading-relaxed text-text-muted">{{ tarea.descripcion }}</p>

          <div class="mt-4 flex items-center gap-2.5">
            <UiAvatar :name="store.tutorPorId(tarea.tutorId)?.nombre" size="sm" />
            <div class="min-w-0">
              <p class="truncate text-[12.5px] font-medium text-text">
                {{ store.tutorPorId(tarea.tutorId)?.nombre }}
              </p>
              <p class="text-[11.5px] text-text-subtle">{{ store.tutorPorId(tarea.tutorId)?.cargo }}</p>
            </div>
          </div>

          <div
            :class="
              cn(
                'mt-4 flex items-center gap-2 rounded-lg px-3 py-2 text-[12.5px]',
                vencida(tarea) ? 'bg-danger-soft text-danger' : 'bg-surface-2 text-text-muted',
              )
            "
          >
            <UiIcon name="clock" :size="14" />
            <span>
              {{ vencida(tarea) ? 'Venció' : 'Límite' }} {{ formatDate(tarea.limite) }}
              · {{ formatRelative(tarea.limite) }}
            </span>
          </div>

          <template #footer>
            <p v-if="tarea.entregas.length" class="min-w-0 flex-1 truncate text-[12px] text-text-subtle">
              <UiIcon name="paperclip" :size="12" class="mr-1 inline" />
              {{ tarea.entregas[tarea.entregas.length - 1].archivo }}
            </p>
            <span v-else class="flex-1" />
            <UiButton
              v-if="puedeEntregar(tarea.estado)"
              size="sm"
              icon="upload"
              class="max-sm:flex-1"
              @click="abrirEntrega(tarea)"
            >
              {{ tarea.estado === 'observado' ? 'Entregar corrección' : 'Entregar' }}
            </UiButton>
          </template>
        </UiCard>
      </li>
    </ul>

    <UiEmptyState
      v-else
      bordered
      icon="check-circle"
      title="Nada por aquí"
      description="No hay tareas en esta lista."
    />

    <UiModal
      v-model:open="abierta"
      title="Enviar entrega"
      :description="objetivo?.titulo"
      icon="upload"
      size="md"
    >
      <div class="flex flex-col gap-5">
        <UiFileDrop v-model="archivos" label="Archivo" accept=".pdf,.docx,.zip" required />
        <UiTextarea v-model="comentario" label="Comentario para tu tutor" hint="Opcional." :rows="3" />
      </div>

      <template #footer>
        <UiButton variant="ghost" @click="abierta = false">Cancelar</UiButton>
        <UiButton icon="send" :disabled="!archivos.length" @click="enviar">Enviar</UiButton>
      </template>
    </UiModal>
  </div>
</template>
