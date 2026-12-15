<script setup lang="ts">
import { computed, ref } from 'vue'
import ActaDefensa from '@/components/jurado/ActaDefensa.vue'
import { useJuradoStore } from '@/stores/jurado'
import { apiErrorMessage } from '@/lib/apiErrorMessage'
import { ordenarActas, ordenarProximas } from '@/lib/notas'
import {
  UiAvatar,
  UiBadge,
  UiButton,
  UiIcon,
  UiModal,
  UiPageHeader,
  UiTable,
  UiTabs,
  formatRelative,
  useToast,
  type TabItem,
  type TableColumn,
} from '@/ui'

const store = useJuradoStore()
const toast = useToast()

/** Cualquier miembro del tribunal puede dar la defensa por realizada cuando llega su fecha. */
const puedeRealizar = (s: { estado: string; at: string }) =>
  s.estado === 'programada' && new Date(s.at).getTime() <= Date.now()

const realizando = ref('')

async function realizar(id: string) {
  realizando.value = id
  try {
    await store.marcarRealizada(id)
    vista.value = 'realizadas'
    toast.success('Defensa realizada', { description: 'Registra la calificación final en el acta de la defensa.', icon: 'check-circle' })
  } catch (error) {
    toast.error('No se pudo registrar', { description: apiErrorMessage(error), icon: 'x-circle' })
  } finally {
    realizando.value = ''
  }
}

const vista = ref<'proximas' | 'realizadas'>('proximas')

const tabs = computed<TabItem[]>(() => [
  { value: 'proximas', label: 'Próximas', icon: 'calendar-check', count: store.sustentaciones.filter((s) => s.estado === 'programada').length },
  { value: 'realizadas', label: 'Realizadas', icon: 'check-circle', count: store.sustentaciones.filter((s) => s.estado === 'realizada').length },
])

/** Próximas por fecha; realizadas con las actas abiertas primero. */
const lista = computed(() =>
  vista.value === 'proximas' ? ordenarProximas(store.sustentaciones) : ordenarActas(store.sustentaciones),
)

const columns: TableColumn[] = [
  { key: 'fecha', label: 'Fecha', width: '11rem' },
  { key: 'estudiante', label: 'Estudiante y tema' },
  { key: 'lugar', label: 'Modalidad', width: '12rem', hideOnMobile: true },
  { key: 'jurado', label: 'Tribunal', width: '13rem', hideOnMobile: true },
  { key: 'actions', label: '', width: '11rem', align: 'right' },
]

const fechaLarga = (iso: string) =>
  new Intl.DateTimeFormat('es-PE', { weekday: 'short', day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }).format(new Date(iso))

/** Acta abierta en ventana: se resuelve desde el store para que siga reactiva. */
const actaId = ref('')
const actaAbierta = computed({
  get: () => actaId.value !== '',
  set: (v: boolean) => { if (!v) actaId.value = '' },
})
const actaSust = computed(() => store.sustentaciones.find((s) => s.id === actaId.value) ?? null)
</script>

<template>
  <div class="flex flex-col gap-5 sm:gap-6">
    <UiPageHeader
      title="Defensas"
      description="Tu agenda como miembro del tribunal y el acta de cada defensa realizada."
      icon="calendar-check"
    />

    <UiTabs v-model="vista" :items="tabs" variant="segmented" fill class="sm:w-fit" />

    <UiTable
      :columns="columns"
      :rows="lista"
      fixed
      min-width="54rem"
      empty-icon="calendar"
      :empty-title="vista === 'proximas' ? 'Sin defensas próximas' : 'Aún no participas en defensas'"
      empty-description="Aquí aparecerán las defensas en las que formas parte del tribunal."
    >
      <template #cell-fecha="{ row }">
        <p class="text-[13px] font-medium text-text capitalize">{{ fechaLarga(row.at) }}</p>
        <p v-if="row.estado === 'programada'" class="text-[11.5px] text-text-subtle">{{ formatRelative(row.at) }}</p>
      </template>

      <template #cell-estudiante="{ row }">
        <p class="text-[13px] font-medium text-text">{{ store.tesisPorId(row.tesisId)?.estudiante }}</p>
        <p class="line-clamp-2 text-[12px] leading-snug text-text-muted">{{ store.tesisPorId(row.tesisId)?.titulo }}</p>
      </template>

      <template #cell-lugar="{ row }">
        <UiBadge :tone="row.modo === 'virtual' ? 'info' : 'teal'" size="sm">
          {{ row.modo === 'virtual' ? 'Virtual' : 'Presencial' }}
        </UiBadge>
        <p class="mt-1 flex items-center gap-1.5 truncate text-[12px] text-text-muted">
          <UiIcon :name="row.modo === 'virtual' ? 'video' : 'map-pin'" :size="13" class="shrink-0" />
          <span class="truncate">{{ row.lugar }}</span>
        </p>
      </template>

      <template #cell-jurado="{ row }">
        <div class="flex flex-col gap-1">
          <span v-for="m in [store.yoNombre, ...row.colegas]" :key="m" class="flex items-center gap-1.5">
            <UiAvatar :name="m" size="xs" />
            <span class="truncate text-[12px] text-text">{{ m }}</span>
            <UiBadge v-if="m === store.yoNombre" tone="primary" size="sm">Tú</UiBadge>
          </span>
        </div>
      </template>

      <template #cell-actions="{ row }">
        <UiButton v-if="puedeRealizar(row)" size="xs" icon="check" :loading="realizando === row.id" @click="realizar(row.id)">
          Dar por realizada
        </UiButton>
        <div v-else-if="row.estado === 'realizada'" class="flex flex-col items-end gap-1.5">
          <UiBadge :tone="row.cerrada ? 'success' : 'warning'" :icon="row.cerrada ? 'check-circle' : 'clock'" size="sm">
            {{ row.cerrada ? 'Acta cerrada' : 'Acta pendiente' }}
          </UiBadge>
          <UiButton size="xs" variant="secondary" icon="file-text" @click="actaId = row.id">
            {{ row.cerrada ? 'Ver acta' : 'Calificar' }}
          </UiButton>
        </div>
      </template>
    </UiTable>

    <UiModal v-model:open="actaAbierta" title="Acta de la defensa" icon="award" size="md"
      :description="actaSust ? store.tesisPorId(actaSust.tesisId)?.estudiante : undefined">
      <ActaDefensa v-if="actaSust" :sustentacion="actaSust" />
    </UiModal>
  </div>
</template>
