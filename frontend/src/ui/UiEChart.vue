<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import VChart from 'vue-echarts'
import { use } from 'echarts/core'
import { SVGRenderer } from 'echarts/renderers'
import { BarChart, LineChart } from 'echarts/charts'
import { AriaComponent, GridComponent, LegendComponent, MarkLineComponent, TooltipComponent } from 'echarts/components'
import type { EChartsOption } from 'echarts'
import UiIcon from './UiIcon.vue'
import { useTheme } from './useTheme'

// Solo los módulos que usamos: la librería completa pesa varias veces más.
use([SVGRenderer, BarChart, LineChart, GridComponent, TooltipComponent, LegendComponent, MarkLineComponent, AriaComponent])

/** Colores de la paleta del sistema (`--chart-*` y tokens de texto), resueltos para el tema activo. */
export interface ChartTokens {
  series: string
  pending: string
  progress: string
  good: string
  warning: string
  critical: string
  grid: string
  axis: string
  surface: string
  border: string
  text: string
  muted: string
  subtle: string
  font: string
}

/**
 * Gráfica de ECharts con la identidad de SIGET. La opción se construye con los tokens del tema
 * (así el modo oscuro usa sus propios tonos validados, no una inversión automática) y se vuelve a
 * construir al cambiar de tema. Siempre ofrece una vista de tabla: nada depende solo del color.
 */
const props = withDefaults(
  defineProps<{
    /** Construye la opción con los colores del tema activo. */
    option: (t: ChartTokens) => EChartsOption
    /** Nombre accesible de la gráfica. */
    label: string
    /** Alto en px. */
    height?: number
    /** Datos en forma de tabla (encabezados y filas) para la vista accesible. */
    table?: { columns: string[]; rows: (string | number)[][] }
  }>(),
  { height: 280 },
)

const { isDark } = useTheme()
const tokens = ref<ChartTokens | null>(null)
const showTable = ref(false)

function readTokens(): ChartTokens {
  const css = getComputedStyle(document.documentElement)
  const v = (name: string) => css.getPropertyValue(name).trim()
  return {
    series: v('--chart-series'),
    pending: v('--chart-pending'),
    progress: v('--chart-progress'),
    good: v('--chart-good'),
    warning: v('--chart-warning'),
    critical: v('--chart-critical'),
    grid: v('--chart-grid'),
    axis: v('--chart-axis'),
    surface: v('--surface'),
    border: v('--border'),
    text: v('--text'),
    muted: v('--text-muted'),
    subtle: v('--text-subtle'),
    font: getComputedStyle(document.body).fontFamily,
  }
}

onMounted(() => (tokens.value = readTokens()))
// La clase `dark` se aplica en el mismo tick: se espera al siguiente cuadro para leer los tokens nuevos.
watch(isDark, () => requestAnimationFrame(() => (tokens.value = readTokens())))

/** Estilo común (ejes discretos, rejilla tenue, tooltip con la superficie del tema) + la opción propia. */
const merged = computed<EChartsOption | null>(() => {
  const t = tokens.value
  if (!t) return null
  const own = props.option(t)
  const axis = {
    axisLine: { lineStyle: { color: t.axis } },
    axisTick: { show: false },
    axisLabel: { color: t.muted, fontSize: 11.5 },
    splitLine: { lineStyle: { color: t.grid } },
  }
  const withAxis = (a: unknown) =>
    Array.isArray(a) ? a.map((x) => ({ ...axis, ...x })) : a ? { ...axis, ...(a as object) } : undefined
  return {
    animationDuration: 600,
    animationEasing: 'cubicOut',
    aria: { enabled: true, label: { description: props.label } },
    textStyle: { fontFamily: t.font, color: t.muted },
    grid: { left: 8, right: 16, top: 16, bottom: 8, containLabel: true },
    ...own,
    tooltip: {
      backgroundColor: t.surface,
      borderColor: t.border,
      borderWidth: 1,
      padding: [8, 10],
      textStyle: { color: t.text, fontSize: 12, fontFamily: t.font },
      extraCssText: 'border-radius:10px;box-shadow:0 8px 24px rgb(0 0 0 / .12);',
      ...(own.tooltip as object),
    },
    legend: own.legend
      ? { textStyle: { color: t.muted, fontSize: 12 }, itemWidth: 10, itemHeight: 10, icon: 'roundRect', ...(own.legend as object) }
      : undefined,
    xAxis: withAxis(own.xAxis) as EChartsOption['xAxis'],
    yAxis: withAxis(own.yAxis) as EChartsOption['yAxis'],
  }
})
</script>

<template>
  <div class="flex flex-col gap-2">
    <div v-if="table" class="flex justify-end">
      <button
        type="button"
        class="inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-[11.5px] font-medium text-text-muted hover:bg-surface-3 hover:text-text"
        :aria-pressed="showTable"
        @click="showTable = !showTable"
      >
        <UiIcon :name="showTable ? 'bar-chart' : 'list-checks'" :size="13" />
        {{ showTable ? 'Ver gráfica' : 'Ver tabla' }}
      </button>
    </div>

    <div v-if="table && showTable" class="overflow-auto" :style="{ maxHeight: `${height}px` }">
      <table class="w-full text-left text-[12.5px]">
        <caption class="sr-only">{{ label }}</caption>
        <thead class="sticky top-0 bg-surface text-[11px] tracking-[0.06em] text-text-subtle uppercase">
          <tr>
            <th v-for="c in table.columns" :key="c" class="py-1.5 pr-3 font-semibold">{{ c }}</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-border-subtle">
          <tr v-for="(r, i) in table.rows" :key="i">
            <td v-for="(cell, j) in r" :key="j" :class="['py-1.5 pr-3', j ? 'tabular-nums text-text' : 'text-text-muted']">
              {{ cell }}
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <VChart
      v-else-if="merged"
      :option="merged"
      :style="{ height: `${height}px` }"
      :aria-label="label"
      role="img"
      autoresize
    />
    <div v-else :style="{ height: `${height}px` }" />
  </div>
</template>
