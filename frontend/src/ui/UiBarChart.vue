<script setup lang="ts">
import { computed, ref } from 'vue'
import type { ChartDatum } from './types'
import { cn } from './utils'
import { useReveal } from './useChartMotion'

/**
 * Gráfica de barras de una sola serie (un color). Las barras crecen desde la línea base al montarse,
 * llevan el valor en la punta y tienen su vista de tabla. En móvil, la vertical se dibuja en horizontal
 * para que las etiquetas largas se lean completas.
 */
const props = withDefaults(
  defineProps<{
    items: ChartDatum[]
    /** Nombre accesible de la gráfica; también titula la vista de tabla. */
    label: string
    orientation?: 'horizontal' | 'vertical'
    /** Encabezado de la columna de valores en la vista de tabla. */
    valueLabel?: string
    /** Máximo de la escala; por defecto, un número redondo por encima del mayor valor. */
    max?: number
    /** Línea de referencia, p. ej. la nota mínima para aprobar. */
    reference?: { value: number; label: string }
    /** Alto del área de dibujo en vertical, en px (las etiquetas del eje van aparte). */
    height?: number
    format?: (value: number) => string
  }>(),
  { orientation: 'horizontal', valueLabel: 'Valor', height: 180 },
)

const revealed = useReveal()
const showTable = ref(false)

const numberFormat = new Intl.NumberFormat('es-PE', { maximumFractionDigits: 1 })
const fmt = (value: number) => (props.format ? props.format(value) : numberFormat.format(value))

/** Redondea hacia arriba a 1, 2, 2,5, 5 o 10 × 10ⁿ. */
function niceCeil(n: number): number {
  if (n <= 0) return 1
  const exp = 10 ** Math.floor(Math.log10(n))
  const f = n / exp
  return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * exp
}

const domainMax = computed(
  () => props.max ?? niceCeil(Math.max(1, props.reference?.value ?? 0, ...props.items.map((i) => i.value))),
)
const pct = (value: number) => Math.max(0, Math.min(100, (value / domainMax.value) * 100))

const motion = (i: number) => ({
  transitionDuration: '900ms',
  transitionTimingFunction: 'var(--ease-premium)',
  transitionDelay: `${i * 70}ms`,
})
</script>

<template>
  <figure :aria-label="label" class="m-0">
    <!-- ── Vista de tabla (equivalente accesible) ──────────── -->
    <table v-if="showTable" class="w-full text-[13px]">
      <caption class="sr-only">{{ label }}</caption>
      <thead>
        <tr class="border-b border-border text-left text-[11.5px] text-text-subtle">
          <th class="py-2 font-medium">Categoría</th>
          <th class="py-2 text-right font-medium">{{ valueLabel }}</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="item in items" :key="item.key" class="border-b border-border-subtle last:border-0">
          <td class="py-2 text-text">{{ item.label }}</td>
          <td class="py-2 text-right font-semibold text-text tabular-nums">{{ fmt(item.value) }}</td>
        </tr>
      </tbody>
    </table>

    <template v-else>
      <!-- ── Vertical (columnas), desde sm ───────────────────── -->
      <div v-if="orientation === 'vertical'" class="hidden sm:block">
        <div
          class="flex items-end gap-2 border-b md:gap-3"
          :style="{ height: `${height}px`, borderColor: 'var(--chart-axis)' }"
        >
          <div
            v-for="(item, i) in items"
            :key="item.key"
            tabindex="0"
            :aria-label="`${item.label}: ${fmt(item.value)}`"
            class="group relative flex h-full min-w-0 flex-1 flex-col items-center justify-end rounded-t-lg outline-none transition-colors hover:bg-surface-2 focus-visible:bg-surface-2 focus-visible:ring-2 focus-visible:ring-ring"
          >
            <span
              class="mb-1 text-[12px] font-semibold text-text tabular-nums transition-opacity"
              :style="{ ...motion(i), opacity: revealed ? 1 : 0 }"
            >
              {{ fmt(item.value) }}
            </span>
            <div
              class="w-full max-w-6 rounded-t-[4px] transition-[height,filter] group-hover:brightness-110 group-focus-visible:brightness-110"
              :style="{
                ...motion(i),
                background: 'var(--chart-series)',
                height: revealed ? `calc((100% - 1.5rem) * ${pct(item.value) / 100})` : '0px',
              }"
            />

            <!-- Tooltip: el valor manda, la etiqueta acompaña -->
            <div
              role="tooltip"
              class="pointer-events-none absolute bottom-[calc(100%+6px)] left-1/2 z-10 w-max max-w-[14rem] -translate-x-1/2 translate-y-1 rounded-lg border border-border bg-surface px-2.5 py-1.5 text-left opacity-0 shadow-md transition-[opacity,transform] duration-150 group-hover:translate-y-0 group-hover:opacity-100 group-focus-visible:translate-y-0 group-focus-visible:opacity-100"
            >
              <p class="text-[13px] font-semibold text-text tabular-nums">{{ fmt(item.value) }}</p>
              <p class="text-[11.5px] text-text-muted">{{ item.label }}</p>
              <p v-if="item.hint" class="mt-0.5 text-[11px] text-text-subtle">{{ item.hint }}</p>
            </div>
          </div>
        </div>
        <div class="mt-2 flex gap-2 md:gap-3">
          <span
            v-for="item in items"
            :key="item.key"
            :title="item.label"
            class="line-clamp-2 min-w-0 flex-1 text-center text-[11px] leading-tight text-text-muted hyphens-auto [overflow-wrap:anywhere]"
          >
            {{ item.label }}
          </span>
        </div>
      </div>

      <!-- ── Horizontal (y vertical en móvil) ─────────────────── -->
      <ul :class="cn('flex flex-col', orientation === 'vertical' && 'sm:hidden')">
        <li
          v-for="(item, i) in items"
          :key="item.key"
          tabindex="0"
          :aria-label="`${item.label}: ${fmt(item.value)}${item.hint ? ` · ${item.hint}` : ''}`"
          :title="item.hint"
          class="group grid grid-cols-1 items-center gap-0.5 rounded-lg px-1 py-1.5 outline-none transition-colors hover:bg-surface-2 focus-visible:ring-2 focus-visible:ring-ring sm:grid-cols-[minmax(0,11rem)_1fr] sm:gap-3"
        >
          <!-- En móvil la etiqueta va sobre su barra, completa; desde sm, a su izquierda -->
          <span class="text-[12.5px] text-text-muted sm:truncate" :title="item.label">{{ item.label }}</span>
          <div class="relative h-[22px] w-[calc(100%-3.25rem)]">
            <div
              v-if="reference"
              aria-hidden="true"
              class="absolute -top-1.5 -bottom-1.5 w-px bg-text-subtle/60"
              :style="{ left: `${pct(reference.value)}%` }"
            />
            <div
              class="absolute top-1/2 left-0 h-3.5 -translate-y-1/2 rounded-r-[4px] transition-[width,filter] group-hover:brightness-110 group-focus-visible:brightness-110"
              :style="{ ...motion(i), background: 'var(--chart-series)', width: revealed ? `${pct(item.value)}%` : '0%' }"
            />
            <span
              class="absolute top-1/2 -translate-y-1/2 pl-1.5 text-[12px] font-semibold whitespace-nowrap text-text tabular-nums transition-[left]"
              :style="{ ...motion(i), left: revealed ? `${pct(item.value)}%` : '0%' }"
            >
              {{ fmt(item.value) }}
            </span>
          </div>
        </li>
      </ul>
    </template>

    <figcaption class="mt-3 flex flex-wrap items-center justify-between gap-2 text-[11.5px] text-text-subtle">
      <span v-if="reference && !showTable" class="inline-flex items-center gap-1.5">
        <span aria-hidden="true" class="inline-block h-3 w-px bg-text-subtle/60" />
        {{ reference.label }}: {{ fmt(reference.value) }}
      </span>
      <span v-else />
      <button
        type="button"
        class="rounded font-medium text-text-muted underline-offset-2 hover:text-text hover:underline focus-visible:outline-2 focus-visible:outline-ring"
        :aria-pressed="showTable"
        @click="showTable = !showTable"
      >
        {{ showTable ? 'Ver gráfica' : 'Ver tabla' }}
      </button>
    </figcaption>
  </figure>
</template>
