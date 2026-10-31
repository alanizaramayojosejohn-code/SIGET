<script setup lang="ts">
import UiIcon from './UiIcon.vue'
import type { IconName } from './icons'
import { cn } from './utils'

withDefaults(
  defineProps<{
    icon?: IconName
    title: string
    description?: string
    size?: 'sm' | 'md' | 'lg'
    /** Enmarca el bloque con borde discontinuo */
    bordered?: boolean
  }>(),
  { icon: 'inbox', size: 'md' },
)
</script>

<template>
  <div
    :class="
      cn(
        'flex flex-col items-center justify-center text-center',
        size === 'sm' ? 'gap-2 py-8' : size === 'lg' ? 'gap-4 py-20' : 'gap-3 py-14',
        bordered && 'rounded-2xl border border-dashed border-border bg-surface-2/50',
      )
    "
  >
    <div
      :class="
        cn(
          'grid place-items-center rounded-2xl bg-surface-3 text-text-subtle',
          size === 'sm' ? 'size-10' : size === 'lg' ? 'size-16' : 'size-14',
        )
      "
    >
      <UiIcon :name="icon" :size="size === 'sm' ? 18 : size === 'lg' ? 28 : 24" />
    </div>

    <div class="max-w-sm px-6">
      <p :class="cn('font-semibold text-text', size === 'sm' ? 'text-sm' : 'text-[15px]')">
        {{ title }}
      </p>
      <p v-if="description" class="mt-1 text-[13px] leading-relaxed text-text-muted">
        {{ description }}
      </p>
    </div>

    <div v-if="$slots.default" class="mt-1 flex flex-wrap items-center justify-center gap-2">
      <slot />
    </div>
  </div>
</template>
