<script setup lang="ts">
import { computed } from 'vue'
import UiIcon from './UiIcon.vue'
import type { IconName } from './icons'
import { cn } from './utils'

type Tone = 'primary' | 'accent' | 'success' | 'warning' | 'danger' | 'violet' | 'neutral'

const props = withDefaults(
  defineProps<{
    label: string
    value: string | number
    icon?: IconName
    tone?: Tone
    /** Variación porcentual respecto al periodo anterior */
    delta?: number
    deltaLabel?: string
    hint?: string
    /** Invierte la lectura del delta (menos es mejor) */
    inverse?: boolean
    loading?: boolean
  }>(),
  { tone: 'primary' },
)

const tones: Record<Tone, string> = {
  primary: 'bg-primary-soft text-primary-soft-fg',
  accent: 'bg-accent-soft text-accent-soft-fg',
  success: 'bg-success-soft text-success-soft-fg',
  warning: 'bg-warning-soft text-warning-soft-fg',
  danger: 'bg-danger-soft text-danger-soft-fg',
  violet:
    'bg-violet-50 text-violet-700 dark:bg-violet-500/12 dark:text-violet-300',
  neutral: 'bg-surface-3 text-text-muted',
}

const positive = computed(() =>
  props.delta === undefined ? null : props.inverse ? props.delta < 0 : props.delta > 0,
)
</script>

<template>
  <div
    class="group relative overflow-hidden rounded-2xl border border-border bg-surface p-5 shadow-xs transition-[box-shadow,border-color] duration-200 hover:border-border-strong hover:shadow-md"
  >
    <div class="flex items-start justify-between gap-3">
      <div class="min-w-0">
        <p class="truncate text-[12.5px] font-medium text-text-muted">{{ label }}</p>

        <p class="mt-2 font-display text-[28px] leading-none font-bold tracking-tight text-text">
          <span v-if="loading" class="inline-block h-7 w-16 animate-pulse rounded-md bg-surface-3" />
          <span v-else class="tabular-nums">{{ value }}</span>
        </p>

        <div v-if="delta !== undefined || hint" class="mt-2.5 flex items-center gap-1.5">
          <span
            v-if="delta !== undefined"
            :class="
              cn(
                'inline-flex items-center gap-0.5 rounded-md px-1.5 py-0.5 text-[11.5px] font-semibold tabular-nums',
                positive
                  ? 'bg-success-soft text-success-soft-fg'
                  : 'bg-danger-soft text-danger-soft-fg',
              )
            "
          >
            <UiIcon
              :name="delta > 0 ? 'arrow-up-right' : 'arrow-right'"
              :size="11"
              :class="delta < 0 && 'rotate-45'"
            />
            {{ Math.abs(delta) }}%
          </span>
          <span class="truncate text-[11.5px] text-text-subtle">
            {{ deltaLabel ?? hint }}
          </span>
        </div>
      </div>

      <span
        v-if="icon"
        :class="
          cn(
            'grid size-10 shrink-0 place-items-center rounded-xl transition-transform duration-200 group-hover:scale-105',
            tones[tone],
          )
        "
      >
        <UiIcon :name="icon" :size="18" />
      </span>
    </div>
  </div>
</template>
