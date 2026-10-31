<script setup lang="ts">
import { cn } from './utils'

withDefaults(
  defineProps<{
    variant?: 'text' | 'block' | 'circle'
    width?: string
    height?: string
    /** Número de líneas cuando `variant="text"` */
    lines?: number
  }>(),
  { variant: 'block', lines: 1 },
)
</script>

<template>
  <div v-if="variant === 'text'" class="flex w-full flex-col gap-2">
    <span
      v-for="i in lines"
      :key="i"
      class="relative h-3 overflow-hidden rounded-md bg-surface-3"
      :style="{ width: i === lines && lines > 1 ? '65%' : (width ?? '100%') }"
    >
      <span
        class="absolute inset-0 -translate-x-full bg-linear-to-r from-transparent via-white/45 to-transparent dark:via-white/8"
        style="animation: ui-shimmer 1.6s infinite"
      />
    </span>
  </div>

  <div
    v-else
    :class="
      cn(
        'relative overflow-hidden bg-surface-3',
        variant === 'circle' ? 'rounded-full' : 'rounded-xl',
      )
    "
    :style="{ width: width ?? '100%', height: height ?? '2.5rem' }"
  >
    <span
      class="absolute inset-0 -translate-x-full bg-linear-to-r from-transparent via-white/45 to-transparent dark:via-white/8"
      style="animation: ui-shimmer 1.6s infinite"
    />
  </div>
</template>
