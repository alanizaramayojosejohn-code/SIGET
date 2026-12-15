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
  UiIconButton,
  UiPageHeader,
  UiTable,
  UiTabs,
  formatBytes,
  formatDate,
  formatRelative,
  type TabItem,
  type TableColumn,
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
    .sort((a, b) => new Date(b.subidoEn).getTime() - new Date(a.subidoEn).getTime()),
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

type Fila = {
  id: string
  kind: 'tarea' | 'avance'
  titulo: string
  detalle: string
  origen: 'programada' | 'libre'
  avance?: (typeof avances.value)[number]
  tareaId?: string
}

const columns: TableColumn[] = [
  { key: 'titulo', label: 'Avance' },
  { key: 'origen', label: 'Tipo', width: '10rem', hideOnMobile: true },
  { key: 'estado', label: 'Estado', width: '12rem' },
  { key: 'actions', label: '', width: '5rem', align: 'right' },
]

const filas = computed<Fila[]>(() => [
  ...(mostrarPorEntregar.value
    ? porEntregar.value.map<Fila>((t) => ({
        id: `t-${t.id}`,
        kind: 'tarea',
        titulo: t.titulo,
        detalle: `${store.tutorPorId(t.tutorId)?.nombre ?? ''} · entrega ${formatDate(t.limite, { year: undefined })}`,
        origen: 'programada',
        tareaId: t.id,
      }))
    : []),
  ...visibles.value.map<Fila>((a) => ({
    id: a.id,
    kind: 'avance',
    titulo: a.nombreOriginal,
    detalle: `${a.etapa} · v${a.version} · ${formatBytes(a.tamanoBytes)} · ${formatRelative(a.subidoEn)}`,
    origen: a.origen,
    avance: a,
  })),
])

function abrirFila(f: Fila) {
  if (f.kind === 'tarea') enviarAvance(f.tareaId)
  else if (f.avance) abrir(f.avance)
}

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

    <UiTable
      v-else
      :columns="columns"
      :rows="filas"
      :loading="cargando"
      fixed
      min-width="44rem"
      empty-icon="inbox"
      empty-title="Nada por aquí"
      :empty-description="avances.length ? 'No hay avances de este tipo.' : 'Aún no envías avances. Usa «Enviar avance» para subir el primero.'"
      @row-click="abrirFila"
    >
      <template #cell-titulo="{ row }">
        <p class="truncate text-[13px] font-medium text-text">{{ row.titulo }}</p>
        <p class="truncate text-[11.5px] text-text-subtle">{{ row.detalle }}</p>
      </template>

      <template #cell-origen="{ row }">
        <UiBadge :tone="row.origen === 'programada' ? 'info' : 'neutral'" size="sm">
          {{ row.origen === 'programada' ? 'Programado' : 'Libre' }}
        </UiBadge>
        <p v-if="row.avance && tituloDeTarea(row.avance.tareaId)" class="mt-0.5 truncate text-[11.5px] text-text-subtle">
          {{ tituloDeTarea(row.avance.tareaId) }}
        </p>
      </template>

      <template #cell-estado="{ row }">
        <UiBadge v-if="row.kind === 'tarea'" tone="warning" size="sm" icon="upload">Por entregar</UiBadge>
        <template v-else-if="row.avance">
          <UiBadge v-if="row.avance.versionEnviada" tone="info" size="sm" icon="send">Enviado</UiBadge>
          <UiBadge v-else-if="row.avance.estadoRevision === 'revisado'" tone="success" size="sm" icon="check-circle">Aprobado</UiBadge>
          <UiBadge v-else-if="row.avance.estadoRevision === 'observado'" tone="warning" size="sm" icon="alert-triangle">
            Con observaciones
          </UiBadge>
          <UiBadge v-else tone="neutral" size="sm" icon="clock">En revisión</UiBadge>
        </template>
      </template>

      <template #cell-actions="{ row }">
        <UiButton v-if="row.kind === 'tarea'" size="xs" icon="upload" @click="abrirFila(row)">Entregar</UiButton>
        <UiIconButton v-else icon="eye" label="Ver avance" size="sm" @click="abrirFila(row)" />
      </template>
    </UiTable>

    <EnviarAvanceModal v-model:open="enviando" :tarea-inicial="tareaInicial" />
    <AvanceDetalleModal v-model:open="abierto" :avance="seleccionadoActual" />
  </div>
</template>
