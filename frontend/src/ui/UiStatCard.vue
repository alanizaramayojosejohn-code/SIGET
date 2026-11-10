<script setup lang="ts">
import { computed } from 'vue'
import UiIcon from './UiIcon.vue'
import type { IconName } from './icons'
import { useCountUp } from './useChartMotion'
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
  violet: 'bg-violet-50 text-violet-700 dark:bg-violet-500/12 dark:text-violet-300',
  neutral: 'bg-surface-3 text-text-muted',
}

/** Color del halo y de la línea de acento de cada tono. */
const glows: Record<Tone, string> = {
  primary: 'var(--accent)',
  accent: 'var(--accent)',
  success: 'var(--success)',
  warning: 'var(--warning)',
  danger: 'var(--danger)',
  violet: '#7c3aed',
  neutral: 'var(--text-subtle)',
}

const positive = computed(() =>
  props.delta === undefined ? null : props.inverse ? props.delta < 0 : props.delta > 0,
)

/**
 * La cifra «cuenta» hasta su valor. Acepta números y textos que empiezan con uno
 * («74%», «6,4 d»); cualquier otro texto se muestra tal cual.
 */
const parsed = computed(() => {
  if (typeof props.value === 'number') return { n: props.value, decimals: Number.isInteger(props.value) ? 0 : 1, suffix: '' }
  const m = /^(-?\d+(?:[.,]\d+)?)(.*)$/.exec(props.value.trim())
  if (!m) return null
  const raw = m[1].replace(',', '.')
  return { n: Number(raw), decimals: raw.includes('.') ? raw.split('.')[1].length : 0, suffix: m[2], comma: m[1].includes(',') }
})
const target = computed(() => parsed.value?.n ?? 0)
const counted = useCountUp(target, 1100)
const shown = computed(() => {
  const p = parsed.value
  if (!p) return String(props.value)
  const text = counted.value.toFixed(p.decimals)
  return (('comma' in p && p.comma) ? text.replace('.', ',') : text) + p.suffix
})
</script>

<template>
  <div
    v-spotlight
    class="group card-premium spotlight overflow-hidden rounded-2xl p-5 hover:-translate-y-0.5 hover:border-border-strong hover:shadow-[var(--shadow-card-hover)]"
    :style="{ '--tone': glows[tone] }"
  >
    <!-- Halo del tono: discreto en reposo, se enciende al pasar el cursor -->
    <span
      aria-hidden="true"
      class="pointer-events-none absolute -top-12 -right-12 size-36 rounded-full opacity-[0.07] blur-2xl transition-[opacity,transform] duration-500 ease-[var(--ease-premium)] group-hover:scale-125 group-hover:opacity-[0.16]"
      :style="{ background: 'var(--tone)' }"
    />

    <div class="relative flex items-start justify-between gap-3">
      <div class="min-w-0">
        <p class="truncate text-[12.5px] font-medium text-text-muted">{{ label }}</p>

        <p class="mt-2 font-display text-[28px] leading-none font-bold tracking-tight text-text">
          <span v-if="loading" class="inline-block h-7 w-16 animate-pulse rounded-md bg-surface-3" />
          <span v-else class="tabular-nums">{{ shown }}</span>
        </p>

        <div v-if="delta !== undefined || hint" class="mt-2.5 flex items-center gap-1.5">
          <span
            v-if="delta !== undefined"
            :class="
              cn(
                'inline-flex items-center gap-0.5 rounded-md px-1.5 py-0.5 text-[11.5px] font-semibold tabular-nums',
                positive ? 'bg-success-soft text-success-soft-fg' : 'bg-danger-soft text-danger-soft-fg',
              )
            "
          >
            <UiIcon :name="delta > 0 ? 'arrow-up-right' : 'arrow-right'" :size="11" :class="delta < 0 && 'rotate-45'" />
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
            'grid size-10 shrink-0 place-items-center rounded-xl ring-1 ring-inset ring-black/[0.03] transition-transform duration-300 ease-[var(--ease-premium)] group-hover:-rotate-6 group-hover:scale-110',
            tones[tone],
          )
        "
      >
        <UiIcon :name="icon" :size="18" />
      </span>
    </div>

    <!-- Línea de acento inferior que crece desde la izquierda -->
    <span
      aria-hidden="true"
      class="absolute inset-x-0 bottom-0 h-0.5 origin-left scale-x-0 transition-transform duration-500 ease-[var(--ease-premium)] group-hover:scale-x-100"
      :style="{ background: 'linear-gradient(90deg, var(--tone), transparent)' }"
    />
  </div>
</template>
