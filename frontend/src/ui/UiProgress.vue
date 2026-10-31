<script setup lang="ts">
import { computed } from 'vue'
import { cn } from './utils'

type Tone = 'primary' | 'accent' | 'success' | 'warning' | 'danger'

const props = withDefaults(
  defineProps<{
    /** Valor actual (0–max) */
    value: number
    max?: number
    tone?: Tone
    size?: 'xs' | 'sm' | 'md'
    label?: string
    /** Muestra el porcentaje a la derecha de la etiqueta */
    showValue?: boolean
  }>(),
  { max: 100, tone: 'accent', size: 'sm' },
)

const pct = computed(() =>
  Math.max(0, Math.min(100, Math.round((props.value / props.max) * 100))),
)

const tones: Record<Tone, string> = {
  primary: 'bg-primary',
  accent: 'bg-accent',
  success: 'bg-success',
  warning: 'bg-warning',
  danger: 'bg-danger',
}

const heights = { xs: 'h-1', sm: 'h-1.5', md: 'h-2.5' }
</script>

<template>
  <div class="w-full">
    <div
      v-if="label || showValue"
      class="mb-1.5 flex items-baseline justify-between gap-3"
    >
      <span class="text-[12.5px] font-medium text-text-muted">{{ label }}</span>
      <span v-if="showValue" class="text-[12.5px] font-semibold tabular-nums text-text">
        {{ pct }}%
      </span>
    </div>

    <div
      role="progressbar"
      :aria-valuenow="value"
      :aria-valuemin="0"
      :aria-valuemax="max"
      :aria-label="label"
      :class="cn('w-full overflow-hidden rounded-full bg-surface-3', heights[size])"
    >
      <div
        :class="cn('h-full rounded-full transition-[width] duration-500 ease-[var(--ease-premium)]', tones[tone])"
        :style="{ width: `${pct}%` }"
      />
    </div>
  </div>
</template>
