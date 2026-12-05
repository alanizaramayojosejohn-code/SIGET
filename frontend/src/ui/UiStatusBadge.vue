<script setup lang="ts">
import { computed } from 'vue'
import UiBadge from './UiBadge.vue'
import { thesisStatusMeta, type EstadoTesis } from './status'

const props = withDefaults(
  defineProps<{
    status: EstadoTesis
    size?: 'sm' | 'md'
    /** Muestra el icono del estado en lugar del punto */
    withIcon?: boolean
  }>(),
  { size: 'md' },
)

const meta = computed(() => thesisStatusMeta[props.status])
</script>

<template>
  <UiBadge
    :tone="meta.tono"
    :size="size"
    :dot="!withIcon"
    :icon="withIcon ? meta.icono : undefined"
    :title="meta.pista"
  >
    {{ meta.etiqueta }}
  </UiBadge>
</template>
