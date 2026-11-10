<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import type { EChartsOption } from 'echarts'
import { api, apiErrorMessage, listarTodo } from '@/lib/api'
import { backendEnabled } from '@/lib/config'
import type { AsesorCargaApi, TesisApiCompleta } from '@/lib/tesis-api'
// Importado directo (no desde `@/ui`) para que ECharts solo se cargue en esta pantalla.
import UiEChart, { type ChartTokens } from '@/ui/UiEChart.vue'
import {
  UiAlert,
  UiCard,
  UiPageHeader,
  UiSelect,
  UiSkeleton,
  UiStatCard,
  thesisStatusMeta,
  type SelectOption,
  type ThesisStatus,
} from '@/ui'

// ── Datos ────────────────────────────────────────────────────

interface DefensaApi {
  id: string
  startsAt: string
  status: 'programada' | 'realizada'
  thesis: { id: string }
  acta: { closed: boolean; finalScore: number | null; result: 'aprobado' | 'desaprobado' | null }
}

/** Nota mínima aprobatoria (escala vigesimal). */
const NOTA_MINIMA = 11

const tesis = ref<TesisApiCompleta[]>([])
const defensas = ref<DefensaApi[]>([])
const asesores = ref<AsesorCargaApi[]>([])
const cargando = ref(true)
const errorCarga = ref('')

/** Datos de ejemplo reproducibles para el modo demostración. */
function demo() {
  let semilla = 7
  const azar = () => ((semilla = (semilla * 16807) % 2147483647) - 1) / 2147483646
  const estados: ThesisStatus[] = ['propuesta', 'tema_aprobado', 'observada', 'en_desarrollo', 'en_desarrollo', 'en_desarrollo', 'en_revision', 'jurado', 'sustentacion', 'aprobada', 'aprobada', 'desaprobada']
  const lineas = ['Ciencia de datos', 'Ingeniería de software', 'Redes y seguridad', 'Sistemas de información', 'Inteligencia artificial']
  const periodos = ['2025-I', '2025-II', '2026-I', '2026-II']
  const docentes = ['Mg. Carla Meneses', 'Dr. Hernán Cáceres', 'Mg. Lucía Paredes', 'Dr. Raúl Ticona', 'Mg. Edwin Quispe']
  const t: TesisApiCompleta[] = Array.from({ length: 64 }, (_, i) => {
    const periodo = periodos[Math.floor(azar() * periodos.length)]
    const antiguo = periodo < '2026-I'
    const status = antiguo ? (azar() < 0.8 ? 'aprobada' : azar() < 0.5 ? 'desaprobada' : 'sustentacion') : estados[Math.floor(azar() * estados.length)]
    return {
      id: `t${i}`, code: `EXP-2026-${String(i + 1).padStart(4, '0')}`, title: `Tesis ${i + 1}`,
      line: lineas[Math.floor(azar() ** 1.4 * lineas.length)], modality: 'tesis', status, period: periodo,
      createdAt: '', updatedAt: '', report: null,
      student: { id: `s${i}`, name: `Estudiante ${i + 1}`, email: '', studentCode: null },
      tutors: [{ id: `d${i % 5}`, name: docentes[i % 5], email: '', area: null, role: 'asesor' }], jury: [],
    }
  })
  const hoy = new Date()
  const d: DefensaApi[] = t
    .filter((x) => ['aprobada', 'desaprobada', 'sustentacion'].includes(x.status))
    .map((x, i) => {
      const fecha = new Date(hoy.getFullYear(), hoy.getMonth() - Math.floor(azar() * 12), 1 + Math.floor(azar() * 27), 10)
      const nota = x.status === 'desaprobada' ? 7 + Math.round(azar() * 6) / 2 : 12 + Math.round(azar() * 14) / 2
      const cerrada = x.status !== 'sustentacion'
      return {
        id: `df${i}`, startsAt: fecha.toISOString(), status: cerrada ? 'realizada' : 'programada', thesis: { id: x.id },
        acta: { closed: cerrada, finalScore: cerrada ? nota : null, result: cerrada ? (nota >= NOTA_MINIMA ? 'aprobado' : 'desaprobado') : null },
      }
    })
  const a: AsesorCargaApi[] = docentes.map((name, i) => ({ id: `d${i}`, name, area: null, load: [8, 6, 5, 3, 7][i], capacity: 8, full: i === 0 }))
  return { t, d, a }
}

async function cargar() {
  cargando.value = true
  errorCarga.value = ''
  try {
    if (!backendEnabled) {
      const { t, d, a } = demo()
      tesis.value = t
      defensas.value = d
      asesores.value = a
      return
    }
    const [t, d, a] = await Promise.all([
      listarTodo<TesisApiCompleta>('/theses'),
      listarTodo<DefensaApi>('/defenses'),
      api.get<{ data: AsesorCargaApi[] }>('/advisors/load').then((r) => r.data.data),
    ])
    tesis.value = t
    defensas.value = d
    asesores.value = a
  } catch (error) {
    errorCarga.value = apiErrorMessage(error, 'No pudimos cargar los datos de los reportes.')
  } finally {
    cargando.value = false
  }
}

onMounted(cargar)

// ── Filtro de periodo ────────────────────────────────────────

const periodo = ref<string | number | null>('')
const opcionesPeriodo = computed<SelectOption[]>(() => [
  { value: '', label: 'Todos los periodos' },
  ...[...new Set(tesis.value.map((t) => t.period))].sort().reverse().map((p) => ({ value: p, label: p })),
])
const tesisFiltradas = computed(() => tesis.value.filter((t) => !periodo.value || t.period === periodo.value))
const idsFiltrados = computed(() => new Set(tesisFiltradas.value.map((t) => t.id)))
const defensasFiltradas = computed(() => defensas.value.filter((d) => idsFiltrados.value.has(d.thesis.id)))
const actasCerradas = computed(() => defensasFiltradas.value.filter((d) => d.acta.closed && d.acta.finalScore !== null))

const nf = new Intl.NumberFormat('es-PE', { maximumFractionDigits: 1 })

// ── Indicadores ──────────────────────────────────────────────

const activas = computed(() => tesisFiltradas.value.filter((t) => !['aprobada', 'desaprobada', 'archivada'].includes(t.status)).length)
const tasaAprobacion = computed(() => {
  const a = actasCerradas.value
  return a.length ? Math.round((a.filter((d) => d.acta.result === 'aprobado').length / a.length) * 100) : null
})
const promedio = computed(() => {
  const a = actasCerradas.value
  return a.length ? a.reduce((s, d) => s + (d.acta.finalScore ?? 0), 0) / a.length : null
})

// ── 1 · Expedientes por etapa (barras horizontales, una serie) ─────

const ETAPAS: ThesisStatus[] = ['propuesta', 'observada', 'tema_aprobado', 'en_desarrollo', 'en_revision', 'jurado', 'sustentacion', 'aprobada', 'desaprobada']
const porEtapa = computed(() =>
  ETAPAS.map((s) => ({ label: thesisStatusMeta[s].label, value: tesisFiltradas.value.filter((t) => t.status === s).length })),
)

const opcionEtapas = (t: ChartTokens): EChartsOption => ({
  tooltip: { trigger: 'item', formatter: (p) => `${(p as { name: string }).name}: <b>${(p as { value: number }).value}</b> expedientes` },
  xAxis: { type: 'value', minInterval: 1 },
  yAxis: { type: 'category', inverse: true, data: porEtapa.value.map((e) => e.label), splitLine: { show: false } },
  series: [
    {
      type: 'bar',
      data: porEtapa.value.map((e) => e.value),
      barMaxWidth: 18,
      itemStyle: { color: t.series, borderRadius: [0, 4, 4, 0] },
      label: { show: true, position: 'right', color: t.muted, fontSize: 11.5 },
      emphasis: { itemStyle: { opacity: 0.85 } },
    },
  ],
})

// ── 2 · Sustentaciones por mes (línea con relleno suave, una serie) ─────

const meses = computed(() => {
  const hoy = new Date()
  return Array.from({ length: 12 }, (_, i) => new Date(hoy.getFullYear(), hoy.getMonth() - 11 + i, 1))
})
const mesLabel = new Intl.DateTimeFormat('es-PE', { month: 'short', year: '2-digit' })
const sustentacionesMes = computed(() =>
  meses.value.map((m) => ({
    label: mesLabel.format(m).replace('.', ''),
    value: defensasFiltradas.value.filter((d) => {
      const f = new Date(d.startsAt)
      return f.getFullYear() === m.getFullYear() && f.getMonth() === m.getMonth()
    }).length,
  })),
)

const opcionMeses = (t: ChartTokens): EChartsOption => ({
  tooltip: { trigger: 'axis', axisPointer: { type: 'line', lineStyle: { color: t.axis } } },
  xAxis: { type: 'category', boundaryGap: false, data: sustentacionesMes.value.map((m) => m.label), splitLine: { show: false } },
  yAxis: { type: 'value', minInterval: 1 },
  series: [
    {
      name: 'Sustentaciones',
      type: 'line',
      data: sustentacionesMes.value.map((m) => m.value),
      // Monótono: suaviza sin inventar picos ni valles que no existen en los datos.
      smooth: true,
      smoothMonotone: 'x',
      symbol: 'circle',
      symbolSize: 8,
      lineStyle: { width: 2, color: t.series },
      itemStyle: { color: t.series, borderColor: t.surface, borderWidth: 2 },
      areaStyle: { color: t.series, opacity: 0.1 },
    },
  ],
})

// ── 3 · Situación de las tesis por periodo (barras apiladas, colores de estado) ─────

/** Grupos de estado: usan la paleta de estado (reservada), siempre con leyenda y etiqueta. */
const GRUPOS = [
  { key: 'tramite', label: 'En trámite', estados: ['propuesta', 'tema_aprobado', 'observada'], color: 'pending' as const },
  { key: 'curso', label: 'En curso', estados: ['en_desarrollo', 'en_revision', 'jurado', 'sustentacion'], color: 'progress' as const },
  { key: 'aprobada', label: 'Aprobadas', estados: ['aprobada'], color: 'good' as const },
  { key: 'desaprobada', label: 'Desaprobadas', estados: ['desaprobada'], color: 'critical' as const },
]
const periodos = computed(() => [...new Set(tesis.value.map((t) => t.period))].sort())
const porPeriodo = computed(() =>
  GRUPOS.map((g) => ({
    ...g,
    valores: periodos.value.map((p) => tesis.value.filter((t) => t.period === p && g.estados.includes(t.status)).length),
  })),
)

const opcionPeriodos = (t: ChartTokens): EChartsOption => ({
  tooltip: { trigger: 'axis', axisPointer: { type: 'shadow', shadowStyle: { color: t.grid, opacity: 0.4 } } },
  legend: { top: 0, left: 0 },
  grid: { left: 8, right: 16, top: 36, bottom: 8, containLabel: true },
  xAxis: { type: 'category', data: periodos.value, splitLine: { show: false } },
  yAxis: { type: 'value', minInterval: 1 },
  series: porPeriodo.value.map((g, i) => ({
    name: g.label,
    type: 'bar',
    stack: 'total',
    barMaxWidth: 40,
    data: g.valores,
    // Separación de 2px con el color de la superficie entre segmentos; solo el último lleva las esquinas redondeadas.
    itemStyle: {
      color: t[g.color],
      borderColor: t.surface,
      borderWidth: 1,
      borderRadius: i === porPeriodo.value.length - 1 ? [4, 4, 0, 0] : 0,
    },
  })),
})

// ── 4 · Tesis por línea de investigación ─────────────────────

const porLinea = computed(() => {
  const mapa = new Map<string, number>()
  for (const t of tesisFiltradas.value) mapa.set(t.line || 'Sin línea', (mapa.get(t.line || 'Sin línea') ?? 0) + 1)
  return [...mapa.entries()].map(([label, value]) => ({ label, value })).sort((a, b) => b.value - a.value)
})

const opcionLineas = (t: ChartTokens): EChartsOption => ({
  tooltip: { trigger: 'item', formatter: (p) => `${(p as { name: string }).name}: <b>${(p as { value: number }).value}</b> tesis` },
  xAxis: { type: 'value', minInterval: 1 },
  yAxis: { type: 'category', inverse: true, data: porLinea.value.map((l) => l.label), splitLine: { show: false } },
  series: [
    {
      type: 'bar',
      data: porLinea.value.map((l) => l.value),
      barMaxWidth: 18,
      itemStyle: { color: t.series, borderRadius: [0, 4, 4, 0] },
      label: { show: true, position: 'right', color: t.muted, fontSize: 11.5 },
    },
  ],
})

// ── 5 · Carga de asesores frente al cupo ─────────────────────

const cupo = computed(() => asesores.value[0]?.capacity ?? 8)
const cargaOrdenada = computed(() => [...asesores.value].sort((a, b) => b.load - a.load))

const opcionCarga = (t: ChartTokens): EChartsOption => ({
  // Espacio a la derecha para la etiqueta «sin cupo» de quien llegó al máximo.
  grid: { left: 8, right: 72, top: 16, bottom: 8, containLabel: true },
  tooltip: {
    trigger: 'item',
    formatter: (p) => {
      const a = cargaOrdenada.value[(p as { dataIndex: number }).dataIndex]
      return `${a.name}<br/><b>${a.load}</b> de ${a.capacity} tesis${a.full ? ' · sin cupo' : ''}`
    },
  },
  xAxis: { type: 'value', minInterval: 1, max: Math.max(cupo.value, ...asesores.value.map((a) => a.load)) },
  yAxis: { type: 'category', inverse: true, data: cargaOrdenada.value.map((a) => a.name), splitLine: { show: false } },
  series: [
    {
      type: 'bar',
      barMaxWidth: 18,
      // Quien llegó al cupo se marca con el tono de advertencia, y además lo dicen la etiqueta y el tooltip.
      data: cargaOrdenada.value.map((a) => ({ value: a.load, itemStyle: { color: a.full ? t.warning : t.series } })),
      itemStyle: { borderRadius: [0, 4, 4, 0] },
      label: {
        show: true,
        position: 'right',
        color: t.muted,
        fontSize: 11.5,
        formatter: (p) => {
          const a = cargaOrdenada.value[(p as { dataIndex: number }).dataIndex]
          return a.full ? `${a.load} · sin cupo` : String(a.load)
        },
      },
      markLine: {
        symbol: 'none',
        silent: true,
        lineStyle: { color: t.subtle, type: 'dashed', width: 1 },
        label: { formatter: `Cupo: ${cupo.value}`, color: t.muted, fontSize: 11, position: 'insideEndTop' },
        data: [{ xAxis: cupo.value }],
      },
    },
  ],
})

// ── 6 · Distribución de notas finales ────────────────────────

const RANGOS = [
  { label: '0 – 10,5', min: 0, max: 10.5 },
  { label: '11 – 13,5', min: 11, max: 13.5 },
  { label: '14 – 16,5', min: 14, max: 16.5 },
  { label: '17 – 20', min: 17, max: 20 },
]
const distribucion = computed(() =>
  RANGOS.map((r) => ({
    ...r,
    value: actasCerradas.value.filter((d) => (d.acta.finalScore ?? -1) >= r.min && (d.acta.finalScore ?? -1) <= r.max).length,
  })),
)

const opcionNotas = (t: ChartTokens): EChartsOption => ({
  tooltip: { trigger: 'item', formatter: (p) => `Nota ${(p as { name: string }).name}: <b>${(p as { value: number }).value}</b> actas` },
  xAxis: { type: 'category', data: distribucion.value.map((r) => r.label), splitLine: { show: false } },
  yAxis: { type: 'value', minInterval: 1 },
  series: [
    {
      type: 'bar',
      barMaxWidth: 48,
      data: distribucion.value.map((r) => ({ value: r.value, itemStyle: { color: r.max < NOTA_MINIMA ? t.critical : t.series } })),
      itemStyle: { borderRadius: [4, 4, 0, 0] },
      label: { show: true, position: 'top', color: t.muted, fontSize: 11.5 },
    },
  ],
})
</script>

<template>
  <div class="flex flex-col gap-5 sm:gap-6">
    <UiPageHeader
      title="Reportes"
      description="Cómo avanzan las tesis de la escuela: etapas, sustentaciones, resultados y carga de asesores."
      icon="bar-chart"
    />

    <div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <UiSelect v-model="periodo" :options="opcionesPeriodo" size="sm" icon="calendar" class="sm:w-60" />
      <p class="text-[12px] text-text-subtle">
        {{ tesisFiltradas.length }} tesis · {{ defensasFiltradas.length }} sustentaciones
      </p>
    </div>

    <UiAlert v-if="errorCarga" tone="danger" icon="alert-triangle" title="Error de carga">
      {{ errorCarga }}
      <button type="button" class="ml-1 font-medium underline" @click="cargar">Reintentar</button>
    </UiAlert>

    <div v-if="cargando" class="grid gap-5 lg:grid-cols-2">
      <UiSkeleton v-for="n in 4" :key="n" class="h-80 rounded-2xl" />
    </div>

    <template v-else>
      <section class="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <UiStatCard label="Tesis" :value="tesisFiltradas.length" icon="book-open" tone="primary" hint="En el filtro" />
        <UiStatCard label="Activas" :value="activas" icon="workflow" tone="accent" hint="Sin resultado final" />
        <UiStatCard
          label="Aprobación"
          :value="tasaAprobacion === null ? '—' : `${tasaAprobacion}%`"
          icon="award"
          tone="success"
          hint="De las actas cerradas"
        />
        <UiStatCard
          label="Nota promedio"
          :value="promedio === null ? '—' : nf.format(promedio)"
          icon="trending-up"
          tone="violet"
          hint="Escala 0–20"
        />
      </section>

      <div class="grid items-start gap-5 lg:grid-cols-2">
        <UiCard title="Expedientes por etapa" description="Dónde está cada tesis del flujo." icon="workflow">
          <UiEChart
            :option="opcionEtapas"
            label="Expedientes por etapa"
            :height="300"
            :table="{ columns: ['Etapa', 'Expedientes'], rows: porEtapa.map((e) => [e.label, e.value]) }"
          />
        </UiCard>

        <UiCard title="Sustentaciones por mes" description="Últimos 12 meses, programadas y realizadas." icon="calendar-check">
          <UiEChart
            :option="opcionMeses"
            label="Sustentaciones por mes"
            :height="300"
            :table="{ columns: ['Mes', 'Sustentaciones'], rows: sustentacionesMes.map((m) => [m.label, m.value]) }"
          />
        </UiCard>

        <UiCard
          title="Situación por periodo"
          description="Todos los periodos (no depende del filtro), según el estado actual de cada tesis."
          icon="bar-chart"
        >
          <UiEChart
            :option="opcionPeriodos"
            label="Situación de las tesis por periodo"
            :height="300"
            :table="{
              columns: ['Periodo', ...porPeriodo.map((g) => g.label)],
              rows: periodos.map((p, i) => [p, ...porPeriodo.map((g) => g.valores[i])]),
            }"
          />
        </UiCard>

        <UiCard title="Tesis por línea de investigación" description="De la más a la menos frecuente." icon="tag">
          <UiEChart
            :option="opcionLineas"
            label="Tesis por línea de investigación"
            :height="300"
            :table="{ columns: ['Línea', 'Tesis'], rows: porLinea.map((l) => [l.label, l.value]) }"
          />
        </UiCard>

        <UiCard title="Carga de asesores" description="Tesis como asesor principal frente al cupo." icon="user-check">
          <UiEChart
            :option="opcionCarga"
            label="Carga de asesores frente al cupo"
            :height="300"
            :table="{
              columns: ['Asesor', 'Tesis', 'Cupo'],
              rows: cargaOrdenada.map((a) => [a.name, a.load, a.capacity]),
            }"
          />
        </UiCard>

        <UiCard
          title="Notas finales de las actas"
          :description="`Actas cerradas por rango de nota. Se aprueba desde ${NOTA_MINIMA}.`"
          icon="award"
        >
          <UiEChart
            :option="opcionNotas"
            label="Distribución de notas finales"
            :height="300"
            :table="{ columns: ['Rango', 'Actas'], rows: distribucion.map((r) => [r.label, r.value]) }"
          />
        </UiCard>
      </div>
    </template>
  </div>
</template>
