<script setup lang="ts">
import { computed } from 'vue'
import UiBadge from './UiBadge.vue'
import { thesisStatusMeta, type ThesisStatus } from './status'

const props = withDefaults(
  defineProps<{
    status: ThesisStatus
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
    :tone="meta.tone"
    :size="size"
    :dot="!withIcon"
    :icon="withIcon ? meta.icon : undefined"
    :title="meta.hint"
  >
    {{ meta.label }}
  </UiBadge>
</template>
