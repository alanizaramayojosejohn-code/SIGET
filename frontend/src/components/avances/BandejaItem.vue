<script setup lang="ts">
import { computed } from 'vue'
import { rutaAvance } from '@/composables/useLineaTiempoEstudiante'
import { documentoEtapaLabel } from '@/models/documento.model'
import type { PorRevisar } from '@/models/asesor.model'
import { UiAvatar, UiBadge, UiIcon, formatRelative } from '@/ui'

/** Una fila de la bandeja «Por revisar»: un estudiante y su avance pendiente más reciente, o su tema. */
const props = defineProps<{ item: PorRevisar }>()

const esTema = computed(() => props.item.tipo === 'tema')

/** Qué es lo que espera: el tema, un avance libre o una tarea programada. */
const etiqueta = computed(() => {
  if (esTema.value) return 'Tema'
  return props.item.avance?.origen === 'programada' && props.item.entrega ? `Tarea: ${props.item.entrega}` : 'Libre'
})

const detalle = computed(() => {
  const { item } = props
  if (item.tipo === 'tema' || !item.avance) return 'Tema propuesto, espera tu decisión'
  return `${documentoEtapaLabel[item.tipo]} · v${item.avance.version}`
})

const destino = computed(() =>
  props.item.avance
    ? rutaAvance(props.item.estudianteId, props.item.avance.id)
    : { name: 'estudiante-panel', params: { id: props.item.estudianteId }, query: { seccion: 'resumen' } },
)
</script>

<template>
  <RouterLink
    :to="destino"
    class="flex items-center gap-3 rounded-xl border border-border bg-surface-2 p-3 transition-colors hover:border-border-strong"
  >
    <UiAvatar :name="item.estudiante" size="sm" />
    <div class="min-w-0 flex-1">
      <div class="flex min-w-0 items-center gap-2">
        <p class="truncate text-[13.5px] font-medium text-text">{{ item.estudiante }}</p>
        <UiBadge :tone="esTema ? 'info' : 'neutral'" size="sm" class="max-w-[60%] shrink-0 truncate">{{ etiqueta }}</UiBadge>
      </div>
      <p class="truncate text-[12px] text-text-subtle">
        {{ detalle }} · {{ formatRelative(item.fecha) }}
        <span v-if="item.anterioresPendientes" class="font-medium text-warning-soft-fg">
          · +{{ item.anterioresPendientes }} anterior{{ item.anterioresPendientes === 1 ? '' : 'es' }}
        </span>
      </p>
    </div>
    <UiIcon :name="esTema ? 'book-open' : 'file-text'" :size="16" class="shrink-0 text-text-subtle" />
  </RouterLink>
</template>
