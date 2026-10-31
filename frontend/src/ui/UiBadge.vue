<script setup lang="ts">
import UiIcon from './UiIcon.vue'
import type { IconName } from './icons'
import type { BadgeTone } from './types'
import { cn } from './utils'

withDefaults(
  defineProps<{
    tone?: BadgeTone
    size?: 'sm' | 'md'
    /** Punto indicador a la izquierda */
    dot?: boolean
    icon?: IconName
  }>(),
  { tone: 'neutral', size: 'md' },
)

const tones: Record<BadgeTone, string> = {
  neutral: 'bg-surface-3 text-text-muted ring-border',
  primary: 'bg-primary-soft text-primary-soft-fg ring-primary/15',
  accent: 'bg-accent-soft text-accent-soft-fg ring-accent/20',
  success: 'bg-success-soft text-success-soft-fg ring-success/20',
  warning: 'bg-warning-soft text-warning-soft-fg ring-warning/20',
  danger: 'bg-danger-soft text-danger-soft-fg ring-danger/20',
  info: 'bg-info-soft text-info-soft-fg ring-info/20',
  violet:
    'bg-violet-50 text-violet-700 ring-violet-200 dark:bg-violet-500/12 dark:text-violet-300 dark:ring-violet-400/20',
  teal: 'bg-teal-50 text-teal-700 ring-teal-200 dark:bg-teal-500/12 dark:text-teal-300 dark:ring-teal-400/20',
  outline: 'bg-transparent text-text-muted ring-border-strong',
}

const dots: Record<BadgeTone, string> = {
  neutral: 'bg-text-subtle',
  primary: 'bg-primary',
  accent: 'bg-accent',
  success: 'bg-success',
  warning: 'bg-warning',
  danger: 'bg-danger',
  info: 'bg-info',
  violet: 'bg-violet-500',
  teal: 'bg-teal-500',
  outline: 'bg-text-subtle',
}
</script>

<template>
  <span
    :class="
      cn(
        'inline-flex items-center gap-1.5 rounded-full font-medium ring-1 ring-inset whitespace-nowrap',
        size === 'sm' ? 'h-5 px-2 text-[11px]' : 'h-6.5 px-2.5 text-xs',
        tones[tone],
      )
    "
  >
    <span v-if="dot" :class="cn('size-1.5 rounded-full', dots[tone])" />
    <UiIcon v-if="icon" :name="icon" :size="size === 'sm' ? 11 : 13" />
    <slot />
  </span>
</template>
