<script setup lang="ts">
import { storeToRefs } from 'pinia'
import { useRouter } from 'vue-router'
import { rutaAvance } from '@/composables/useLineaTiempoEstudiante'
import { documentoEtapaLabel } from '@/models/documento.model'
import type { PorRevisar } from '@/models/asesor.model'
import { useAsesorStore } from '@/stores/asesor'
import {
  UiAvatar,
  UiBadge,
  UiButton,
  UiPageHeader,
  UiTable,
  formatRelative,
  type TableColumn,
} from '@/ui'

const router = useRouter()
const store = useAsesorStore()
const { porRevisar } = storeToRefs(store)

const columns: TableColumn[] = [
  { key: 'estudiante', label: 'Estudiante' },
  { key: 'tipo', label: 'Documento', width: '14rem' },
  { key: 'detalle', label: 'Detalle', hideOnMobile: true },
  { key: 'fecha', label: 'Pendiente desde', width: '10rem' },
  { key: 'actions', label: '', width: '6.5rem', align: 'right' },
]

const rows = () => porRevisar.value.map((r) => ({ ...r, id: `${r.estudianteId}-${r.tipo}` }))

const esTema = (r: PorRevisar) => r.tipo === 'tema'

const etiqueta = (r: PorRevisar) => {
  if (esTema(r)) return 'Tema'
  return r.avance?.origen === 'programada' && r.entrega ? `Tarea: ${r.entrega}` : 'Libre'
}

const detalle = (r: PorRevisar) =>
  r.tipo === 'tema' || !r.avance
    ? 'Tema propuesto, espera tu decisión'
    : `${documentoEtapaLabel[r.tipo]} · v${r.avance.version}`

const destino = (r: PorRevisar) =>
  r.avance
    ? rutaAvance(r.estudianteId, r.avance.id)
    : { name: 'estudiante-panel', params: { id: r.estudianteId }, query: { seccion: 'resumen' } }

const abrir = (r: PorRevisar) => router.push(destino(r))
</script>

<template>
  <div class="flex flex-col gap-5 sm:gap-6">
    <UiPageHeader
      title="Revisión"
      description="Un ítem por estudiante y documento: su avance pendiente más reciente, libre o programado, y los temas por aprobar."
      icon="inbox"
    >
      <template #meta>
        <UiBadge v-if="porRevisar.length" tone="accent" icon="inbox" size="sm">{{ porRevisar.length }} por revisar</UiBadge>
      </template>
    </UiPageHeader>

    <UiTable
      :columns="columns"
      :rows="rows()"
      fixed
      min-width="46rem"
      empty-icon="inbox"
      empty-title="Nada por revisar"
      empty-description="Cuando tus estudiantes envíen avances o propongan su tema, aparecerán aquí, del más antiguo al más reciente."
      @row-click="abrir"
    >
      <template #cell-estudiante="{ row }">
        <div class="flex items-center gap-2.5">
          <UiAvatar :name="row.estudiante" size="sm" />
          <p class="truncate text-[13px] font-medium text-text">{{ row.estudiante }}</p>
        </div>
      </template>

      <template #cell-tipo="{ row }">
        <UiBadge :tone="esTema(row) ? 'info' : 'neutral'" :icon="esTema(row) ? 'book-open' : 'file-text'" size="sm" class="max-w-full truncate">
          {{ etiqueta(row) }}
        </UiBadge>
      </template>

      <template #cell-detalle="{ row }">
        <p class="truncate text-[12.5px] text-text-muted">{{ detalle(row) }}</p>
        <p v-if="row.anterioresPendientes" class="text-[11.5px] font-medium text-warning-soft-fg">
          +{{ row.anterioresPendientes }} anterior{{ row.anterioresPendientes === 1 ? '' : 'es' }} sin revisar
        </p>
      </template>

      <template #cell-fecha="{ row }">
        <span class="text-[12px] text-text-muted">{{ formatRelative(row.fecha) }}</span>
      </template>

      <template #cell-actions="{ row }">
        <UiButton size="xs" variant="secondary" icon="arrow-right" @click="abrir(row)">Revisar</UiButton>
      </template>
    </UiTable>
  </div>
</template>
