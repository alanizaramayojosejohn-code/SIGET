<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import { documentoEtapaLabel, metaEstadoDocumento } from '@/models/documento.model'
import { useJuradoStore } from '@/stores/jurado'
import {
  UiAlert,
  UiAvatar,
  UiBadge,
  UiButton,
  UiInput,
  UiPageHeader,
  UiStatusBadge,
  UiTable,
  UiTabs,
  type TabItem,
  type TableColumn,
} from '@/ui'

const router = useRouter()
const store = useJuradoStore()

const columns: TableColumn[] = [
  { key: 'codigo', label: 'Proyecto', width: '9rem' },
  { key: 'titulo', label: 'Título y estudiante' },
  { key: 'documentos', label: 'Documentos', width: '18rem', hideOnMobile: true },
  { key: 'actions', label: '', width: '10.5rem', align: 'right' },
]

const abrir = (id: string) => router.push({ name: 'documentos-etapa', params: { id } })

type Filtro = 'todas' | 'por_votar'
const filtro = ref<Filtro>('por_votar')
const busqueda = ref('')

const tabs = computed<TabItem[]>(() => [
  { value: 'por_votar', label: 'Por votar', count: new Set(store.porVotar.map((p) => p.tesis.id)).size },
  { value: 'todas', label: 'Todos', count: store.tesis.length },
])

const lista = computed(() => {
  const q = busqueda.value.trim().toLowerCase()
  return store.tesis.filter((t) => {
    if (filtro.value === 'por_votar' && !store.porVotarDe(t.id)) return false
    return !q || t.titulo.toLowerCase().includes(q) || t.estudiante.toLowerCase().includes(q) || t.codigo.toLowerCase().includes(q)
  })
})
</script>

<template>
  <div class="flex flex-col gap-5 sm:gap-6">
    <UiPageHeader
      title="Proyectos asignados"
      description="Revisa el perfil y el proyecto de cada estudiante, deja observaciones y vota."
      icon="book-open"
    />

    <UiAlert v-if="store.errorCarga" tone="danger" title="No se pudo cargar">
      {{ store.errorCarga }}
    </UiAlert>

    <div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <UiTabs v-model="filtro" :items="tabs" variant="segmented" size="sm" fill class="sm:w-fit" />
      <UiInput v-model="busqueda" icon="search" placeholder="Buscar proyecto o estudiante…" class="sm:w-72" />
    </div>

    <UiTable
      :columns="columns"
      :rows="lista"
      fixed
      min-width="52rem"
      empty-icon="search"
      empty-title="Sin proyectos"
      empty-description="No hay proyectos en esta lista."
      @row-click="(t: any) => abrir(t.id)"
    >
      <template #cell-codigo="{ row }">
        <div class="flex flex-col items-start gap-1.5">
          <span class="font-mono text-[11.5px] font-semibold text-text">{{ row.codigo }}</span>
          <UiStatusBadge :status="row.estado" size="sm" />
        </div>
      </template>

      <template #cell-titulo="{ row }">
        <p class="line-clamp-2 text-[13px] leading-snug font-medium text-text">{{ row.titulo }}</p>
        <div class="mt-1.5 flex items-center gap-2">
          <UiAvatar :name="row.estudiante" size="xs" />
          <span class="truncate text-[11.5px] text-text-subtle">{{ row.estudiante }} · Asesor: {{ row.asesor }}</span>
        </div>
      </template>

      <template #cell-documentos="{ row }">
        <div class="flex flex-col items-start gap-1">
          <div v-for="d in row.documentos" :key="d.tipo" class="flex items-center gap-2">
            <span class="text-[12px] text-text-muted">{{ documentoEtapaLabel[d.tipo] }}</span>
            <UiBadge v-if="d.estado === 'en_revision_jurado' && store.documentos[row.id]?.[d.tipo] && !store.yaVote(store.documentos[row.id][d.tipo]!)" tone="accent" size="sm">
              Espera tu voto
            </UiBadge>
            <UiBadge v-else :tone="metaEstadoDocumento(d.estado).tono" size="sm">
              {{ metaEstadoDocumento(d.estado).label }}
            </UiBadge>
          </div>
          <span v-if="!row.documentos.length" class="text-[12px] text-text-subtle">Sin documentos</span>
        </div>
      </template>

      <template #cell-actions="{ row }">
        <UiButton size="xs" :variant="store.porVotarDe(row.id) ? 'primary' : 'secondary'" :icon="store.porVotarDe(row.id) ? 'pencil' : 'eye'" @click="abrir(row.id)">
          {{ store.porVotarDe(row.id) ? 'Revisar y votar' : 'Ver documentos' }}
        </UiButton>
      </template>
    </UiTable>
  </div>
</template>
