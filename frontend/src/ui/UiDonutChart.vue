<script setup lang="ts">
import { computed, ref } from 'vue'
import UiIcon from './UiIcon.vue'
import type { ChartDatum } from './types'
import { cn } from './utils'
import { useCountUp, useReveal } from './useChartMotion'

/**
 * Dona de partes de un todo (pocos estados, ≤ 6). Los segmentos se dibujan en secuencia al montarse;
 * al pasar por un segmento o por su fila de la leyenda, el centro muestra ese valor y su porcentaje.
 * La leyenda lista nombre, cantidad y porcentaje: es la vista de tabla, así que nada depende del color.
 */
const props = withDefaults(
  defineProps<{
    items: ChartDatum[]
    /** Nombre accesible de la gráfica. */
    label: string
    /** Texto bajo la cifra central cuando no hay un segmento activo. */
    centerLabel?: string
    /** Diámetro en px. */
    size?: number
    format?: (value: number) => string
  }>(),
  { centerLabel: 'Total', size: 168 },
)

const VIEW = 120
const R = 48
const STROKE = 14
const C = 2 * Math.PI * R

const revealed = useReveal()
const active = ref<string | null>(null)

const numberFormat = new Intl.NumberFormat('es-PE', { maximumFractionDigits: 1 })
const fmt = (value: number) => (props.format ? props.format(value) : numberFormat.format(value))

const total = computed(() => props.items.reduce((sum, i) => sum + Math.max(0, i.value), 0))
const shownTotal = useCountUp(total)
/**
 * Porcentaje entero de cada parte, ajustado por mayor resto para que la suma sea siempre 100
 * (redondear cada uno por separado puede dar 99 % o 101 %).
 */
const shares = computed(() => {
  const parts = props.items.map((i) => {
    const exact = total.value ? (Math.max(0, i.value) / total.value) * 100 : 0
    return { key: i.key, exact, whole: Math.floor(exact) }
  })
  let rest = total.value ? 100 - parts.reduce((sum, p) => sum + p.whole, 0) : 0
  for (const p of [...parts].sort((a, b) => b.exact - b.whole - (a.exact - a.whole))) {
    if (rest <= 0) break
    if (p.exact > p.whole) {
      p.whole += 1
      rest -= 1
    }
  }
  return new Map(parts.map((p) => [p.key, p.whole]))
})
const share = (item: ChartDatum) => shares.value.get(item.key) ?? 0
const colorOf = (item: ChartDatum) => `var(--chart-${item.color ?? 'series'})`

/** Segmentos con su largo y su inicio sobre la circunferencia, separados por un hueco de 2 px. */
const segments = computed(() => {
  const visible = props.items.filter((i) => i.value > 0)
  const gap = visible.length > 1 ? (2 * VIEW) / props.size : 0
  let start = 0
  return visible.map((item, index) => {
    const full = (item.value / total.value) * C
    const segment = { item, index, start, length: Math.max(0, full - gap) }
    start += full
    return segment
  })
})

const activeItem = computed(() => props.items.find((i) => i.key === active.value) ?? null)

const summary = computed(
  () => `${props.label}: ${props.items.map((i) => `${i.label} ${fmt(i.value)} (${share(i)} %)`).join(', ')}`,
)
</script>

<template>
  <!-- Se adapta al ancho de su tarjeta (no al de la pantalla): angosta, la leyenda va debajo -->
  <div class="@container">
  <figure class="m-0 flex flex-col items-center gap-5 @md:flex-row @md:items-center @md:gap-6">
    <div class="relative shrink-0" :style="{ width: `${size}px`, height: `${size}px` }">
      <svg :viewBox="`0 0 ${VIEW} ${VIEW}`" class="size-full" role="img" :aria-label="summary">
        <!-- Pista: solo se ve sin datos -->
        <circle
          v-if="!segments.length"
          :cx="VIEW / 2"
          :cy="VIEW / 2"
          :r="R"
          fill="none"
          stroke="var(--surface-3)"
          :stroke-width="STROKE"
        />
        <circle
          v-for="s in segments"
          :key="s.item.key"
          :cx="VIEW / 2"
          :cy="VIEW / 2"
          :r="R"
          fill="none"
          :stroke="colorOf(s.item)"
          :stroke-width="active === s.item.key ? STROKE + 3 : STROKE"
          :stroke-dasharray="`${revealed ? s.length : 0} ${C}`"
          :stroke-dashoffset="-s.start"
          :transform="`rotate(-90 ${VIEW / 2} ${VIEW / 2})`"
          class="cursor-pointer transition-[stroke-dasharray,stroke-width,opacity]"
          :style="{
            transitionDuration: '900ms, 200ms, 200ms',
            transitionTimingFunction: 'var(--ease-premium)',
            transitionDelay: revealed && !active ? `${s.index * 140}ms, 0ms, 0ms` : '0ms',
            opacity: active && active !== s.item.key ? 0.28 : 1,
            pointerEvents: 'stroke',
          }"
          @pointerenter="active = s.item.key"
          @pointerleave="active = null"
        />
      </svg>

      <!-- Centro: el total, o el segmento activo -->
      <div class="pointer-events-none absolute inset-0 grid place-items-center text-center">
        <div v-if="activeItem" class="px-6">
          <p class="font-display text-[28px] leading-none font-bold text-text">{{ fmt(activeItem.value) }}</p>
          <p class="mt-1 text-[11.5px] leading-tight text-text-muted">
            {{ activeItem.label }} · {{ share(activeItem) }} %
          </p>
        </div>
        <div v-else>
          <p class="font-display text-[30px] leading-none font-bold text-text">
            {{ fmt(Math.round(shownTotal)) }}
          </p>
          <p class="mt-1 text-[11.5px] text-text-muted">{{ total ? centerLabel : 'Sin datos' }}</p>
        </div>
      </div>
    </div>

    <!-- Leyenda = vista de tabla: nombre, cantidad y porcentaje -->
    <ul class="flex w-full min-w-0 flex-1 flex-col gap-0.5" :aria-label="`Detalle: ${label}`">
      <li v-for="item in items" :key="item.key">
        <button
          type="button"
          :class="
            cn(
              'flex w-full items-center gap-2.5 rounded-lg px-2 py-1.5 text-left transition-colors',
              'hover:bg-surface-2 focus-visible:bg-surface-2 focus-visible:outline-2 focus-visible:outline-ring',
              active && active !== item.key && 'opacity-60',
            )
          "
          @pointerenter="active = item.key"
          @pointerleave="active = null"
          @focus="active = item.key"
          @blur="active = null"
        >
          <span aria-hidden="true" class="size-2.5 shrink-0 rounded-[3px]" :style="{ background: colorOf(item) }" />
          <UiIcon v-if="item.icon" :name="item.icon" :size="13" class="shrink-0 text-text-subtle" />
          <span class="min-w-0 flex-1 truncate text-[13px] text-text">{{ item.label }}</span>
          <span class="text-[13px] font-semibold text-text tabular-nums">{{ fmt(item.value) }}</span>
          <span class="w-11 text-right text-[12px] text-text-subtle tabular-nums">{{ share(item) }} %</span>
        </button>
      </li>
    </ul>
  </figure>
  </div>
</template>
