<script setup lang="ts">
import { abrirArchivo } from '@/lib/archivos'
import { computed, ref } from 'vue'
import { apiErrorMessage } from '@/lib/apiErrorMessage'
import { useJuradoStore } from '@/stores/jurado'
import type { TesisAsignada } from '@/models/jurado.model'
import {
  UiAlert,
  UiAvatar,
  UiBadge,
  UiButton,
  UiCard,
  UiEmptyState,
  UiIcon,
  UiInput,
  UiPageHeader,
  UiTabs,
  formatDate,
  useToast,
  type TabItem,
  dictamenMeta,
  evalEstadoMeta,
} from '@/ui'

const store = useJuradoStore()
const toast = useToast()

type Filtro = 'todas' | 'por_evaluar' | 'dictaminadas'
const filtro = ref<Filtro>('por_evaluar')
const busqueda = ref('')

const tabs = computed<TabItem[]>(() => [
  { value: 'por_evaluar', label: 'Por evaluar', count: store.porEvaluar.length },
  { value: 'dictaminadas', label: 'Dictaminadas', count: store.tesis.length - store.porEvaluar.length },
  { value: 'todas', label: 'Todas', count: store.tesis.length },
])

const lista = computed(() => {
  const q = busqueda.value.trim().toLowerCase()
  return store.tesis.filter((t) => {
    const dictaminada = store.estadoEval(t.id) === 'dictaminada'
    if (filtro.value === 'por_evaluar' && dictaminada) return false
    if (filtro.value === 'dictaminadas' && !dictaminada) return false
    return !q || t.titulo.toLowerCase().includes(q) || t.estudiante.toLowerCase().includes(q) || t.codigo.toLowerCase().includes(q)
  })
})

async function descargar(t: TesisAsignada) {
  if (!t.informeId) {
    toast.info('Informe no disponible', { description: 'La tesis aún no tiene informe cargado.', icon: 'info' })
    return
  }
  try {
    const resultado = abrirArchivo(await store.descargarInforme(t.id), t.informe.archivo)
    if (resultado === 'descargado') {
      toast.info('Se descargó el archivo', { description: 'Este tipo de archivo no se puede mostrar en el navegador.' })
    } else if (resultado === 'bloqueado') {
      toast.error('El navegador bloqueó la ventana', { description: 'Permite las ventanas emergentes.' })
    }
  } catch (error) {
    toast.error('No se pudo abrir el informe', { description: apiErrorMessage(error), icon: 'x-circle' })
  }
}
</script>

<template>
  <div class="flex flex-col gap-5 sm:gap-6">
    <UiPageHeader
      title="Tesis asignadas"
      description="Revisa el informe de cada tesis y entra a evaluarla."
      icon="book-open"
    />

    <UiAlert v-if="store.errorCarga" tone="danger" title="No se pudo cargar">
      {{ store.errorCarga }}
    </UiAlert>

    <div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <UiTabs v-model="filtro" :items="tabs" variant="segmented" size="sm" fill class="sm:w-fit" />
      <UiInput v-model="busqueda" icon="search" placeholder="Buscar tesis o estudiante…" class="sm:w-72" />
    </div>

    <ul v-if="lista.length" class="grid gap-4 md:grid-cols-2">
      <li v-for="t in lista" :key="t.id" class="min-w-0">
        <UiCard class="h-full">
          <div class="flex items-center justify-between gap-2">
            <span class="font-mono text-[12px] font-semibold text-text-muted">{{ t.codigo }}</span>
            <UiBadge :tone="evalEstadoMeta[store.estadoEval(t.id)].tone" :icon="evalEstadoMeta[store.estadoEval(t.id)].icon" size="sm">
              {{ evalEstadoMeta[store.estadoEval(t.id)].label }}
            </UiBadge>
          </div>

          <h2 class="mt-2 line-clamp-3 text-[14.5px] font-semibold leading-snug text-text">{{ t.titulo }}</h2>

          <div class="mt-3 flex items-center gap-2.5">
            <UiAvatar :name="t.estudiante" size="sm" />
            <div class="min-w-0">
              <p class="truncate text-[13px] font-medium text-text">{{ t.estudiante }}</p>
              <p class="truncate text-[11.5px] text-text-subtle">Asesor: {{ t.asesor }}</p>
            </div>
          </div>

          <div class="mt-4 flex items-center gap-3 rounded-xl border border-border bg-surface-2 p-3">
            <span class="grid size-9 shrink-0 place-items-center rounded-lg bg-surface-3 text-text-muted">
              <UiIcon name="file-text" :size="16" />
            </span>
            <div class="min-w-0 flex-1">
              <p class="truncate text-[12.5px] font-medium text-text">{{ t.informe.archivo }}</p>
              <p class="text-[11.5px] text-text-subtle">Versión {{ t.informe.version }} · {{ formatDate(t.informe.at) }}</p>
            </div>
            <UiButton variant="ghost" size="sm" icon="download" @click="descargar(t)">Ver</UiButton>
          </div>

          <template #footer>
            <div class="flex flex-wrap gap-2">
              <UiButton :to="`/evaluaciones/${t.id}`" :icon="store.estadoEval(t.id) === 'dictaminada' ? 'eye' : 'pencil'">
                {{ store.estadoEval(t.id) === 'dictaminada' ? 'Ver evaluación' : 'Evaluar' }}
              </UiButton>
              <UiButton
                variant="secondary"
                icon="file-text"
                :to="{ name: 'documentos-etapa', params: { id: t.id } }"
              >
                Documentos
              </UiButton>
            </div>
          </template>

          <div v-if="store.evaluaciones[t.id].dictamen" class="mt-3">
            <UiBadge
              :tone="dictamenMeta[store.evaluaciones[t.id].dictamen!].tone"
              :icon="dictamenMeta[store.evaluaciones[t.id].dictamen!].icon"
            >
              Dictamen: {{ dictamenMeta[store.evaluaciones[t.id].dictamen!].label }}
              <template v-if="store.notaDe(t.id) !== null"> · {{ store.notaDe(t.id) }}/20</template>
            </UiBadge>
          </div>
        </UiCard>
      </li>
    </ul>
    <UiEmptyState v-else bordered icon="search" title="Sin tesis" description="No hay tesis en esta lista." />
  </div>
</template>
