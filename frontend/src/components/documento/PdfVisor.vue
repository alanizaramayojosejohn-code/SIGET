<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import type { AnclajeNuevo, ObservacionDocumentoApi } from '@/models/documento.model'
import { UiButton, UiIcon, UiIconButton, UiSpinner } from '@/ui'

/**
 * Visor de PDF (pdf.js) con capa de texto seleccionable, búsqueda, zoom y resaltado de observaciones.
 * - Seleccionar texto muestra «Comentar» y emite el anclaje (página + cita + rectángulo normalizado).
 * - Las observaciones ancladas se pintan sobre la página; hacer clic en una la activa.
 */
const props = defineProps<{
  datos: ArrayBuffer
  observaciones: ObservacionDocumentoApi[]
  /** Permite seleccionar texto para comentar. */
  seleccionable?: boolean
  /** Observación a enfocar; un objeto nuevo (mismo id) vuelve a llevar el visor hasta ella. */
  foco?: { id: string; n: number } | null
  /** Anclaje de la observación que se está redactando: se dibuja como borrador. */
  borrador?: AnclajeNuevo | null
}>()

const emit = defineEmits<{
  comentar: [AnclajeNuevo]
  activar: [string]
  fallo: [string]
}>()

// pdf.js guarda estado privado en sus clases: nunca deben volverse reactivas.
/* eslint-disable @typescript-eslint/no-explicit-any */
let visor: any = null
let eventBus: any = null
let buscador: any = null
let tarea: any = null
let observadorTamano: ResizeObserver | null = null

const contenedor = ref<HTMLDivElement | null>(null)
const visorEl = ref<HTMLDivElement | null>(null)
const envoltorio = ref<HTMLDivElement | null>(null)
const campoBusqueda = ref<HTMLInputElement | null>(null)

const cargando = ref(true)
const paginas = ref(0)
const paginaActual = ref(1)
const modoZoom = ref('page-width')

const buscando = ref(false)
const consulta = ref('')
const coincidencias = ref<{ actual: number; total: number } | null>(null)

/** Botón flotante «Comentar» junto a la selección. */
const boton = ref<{ left: number; top: number; anclaje: AnclajeNuevo } | null>(null)

const presets = [
  { v: 'page-width', t: 'Ajustar al ancho' },
  { v: 'page-fit', t: 'Página completa' },
  { v: '0.75', t: '75 %' },
  { v: '1', t: '100 %' },
  { v: '1.25', t: '125 %' },
  { v: '1.5', t: '150 %' },
  { v: '2', t: '200 %' },
]
const opcionesZoom = computed(() =>
  presets.some((p) => p.v === modoZoom.value)
    ? presets
    : [...presets, { v: modoZoom.value, t: `${Math.round(Number(modoZoom.value) * 100)} %` }],
)

/** Observaciones con ubicación en el documento, en orden de lectura. */
const ubicadas = computed(() =>
  props.observaciones
    .filter((o) => (o.anclaje?.pagina ?? o.pagina) != null)
    .sort(
      (a, b) =>
        (a.anclaje?.pagina ?? a.pagina ?? 0) - (b.anclaje?.pagina ?? b.pagina ?? 0) || (a.anclaje?.y ?? 0) - (b.anclaje?.y ?? 0),
    ),
)

const indiceActivo = computed(() => ubicadas.value.findIndex((o) => o.id === props.foco?.id))

// ── Carga ────────────────────────────────────────────────────
async function iniciar() {
  try {
    const [lib, worker] = await Promise.all([
      import('pdfjs-dist'),
      import('pdfjs-dist/build/pdf.worker.min.mjs?url'),
      import('pdfjs-dist/web/pdf_viewer.css'),
    ])
    lib.GlobalWorkerOptions.workerSrc = worker.default
    // pdf_viewer.mjs lee `globalThis.pdfjsLib` al cargarse: debe existir antes de importarlo.
    ;(globalThis as { pdfjsLib?: unknown }).pdfjsLib = lib
    const vista = await import('pdfjs-dist/web/pdf_viewer.mjs')

    eventBus = new vista.EventBus()
    const enlaces = new vista.PDFLinkService({ eventBus })
    buscador = new vista.PDFFindController({ eventBus, linkService: enlaces })
    visor = new vista.PDFViewer({
      container: contenedor.value!,
      viewer: visorEl.value!,
      eventBus,
      linkService: enlaces,
      findController: buscador,
      annotationEditorMode: lib.AnnotationEditorType.DISABLE,
      removePageBorders: false,
    })
    enlaces.setViewer(visor)

    eventBus.on('pagesinit', () => {
      paginas.value = visor.pagesCount
      visor.currentScaleValue = 'page-width'
    })
    eventBus.on('pagechanging', (e: { pageNumber: number }) => (paginaActual.value = e.pageNumber))
    eventBus.on('scalechanging', (e: { scale: number; presetValue?: string }) => {
      modoZoom.value = e.presetValue ?? String(e.scale)
    })
    eventBus.on('pagerendered', (e: { pageNumber: number }) => pintarPagina(e.pageNumber))
    const actualizarConteo = (e: { matchesCount?: { current: number; total: number } }) => {
      if (e.matchesCount) coincidencias.value = { actual: e.matchesCount.current, total: e.matchesCount.total }
    }
    eventBus.on('updatefindmatchescount', actualizarConteo)
    eventBus.on('updatefindcontrolstate', actualizarConteo)

    // Copia: pdf.js transfiere el buffer al worker y lo deja inutilizable.
    tarea = lib.getDocument({ data: new Uint8Array(props.datos.slice(0)) })
    const documento = await tarea.promise
    visor.setDocument(documento)
    enlaces.setDocument(documento)
    cargando.value = false

    observadorTamano = new ResizeObserver(() => {
      if (visor && ['page-width', 'page-fit', 'auto'].includes(modoZoom.value)) {
        visor.currentScaleValue = modoZoom.value
      }
    })
    observadorTamano.observe(contenedor.value!)
  } catch (e) {
    cargando.value = false
    emit('fallo', e instanceof Error ? e.message : 'No se pudo cargar el visor de PDF.')
  }
}

onMounted(iniciar)

onBeforeUnmount(() => {
  observadorTamano?.disconnect()
  try {
    tarea?.destroy()
    visor?.cleanup()
  } catch {
    /* el visor ya estaba destruido */
  }
})

// ── Navegación y zoom ────────────────────────────────────────
function irAPagina(n: number) {
  if (!visor) return
  visor.currentPageNumber = Math.min(Math.max(1, Math.round(n) || 1), paginas.value)
}

function cambiarPagina(delta: number) {
  irAPagina(paginaActual.value + delta)
}

function zoom(factor: number) {
  if (!visor) return
  visor.currentScale = Math.min(4, Math.max(0.25, visor.currentScale * factor))
}

function elegirZoom(valor: string) {
  if (visor) visor.currentScaleValue = valor
}

// ── Búsqueda ─────────────────────────────────────────────────
async function abrirBusqueda() {
  buscando.value = true
  await nextTick()
  campoBusqueda.value?.focus()
  campoBusqueda.value?.select()
}

function cerrarBusqueda() {
  buscando.value = false
  consulta.value = ''
  coincidencias.value = null
  eventBus?.dispatch('findbarclose', { source: null })
}

function buscar(atras = false, nueva = false) {
  if (!eventBus) return
  if (!consulta.value.trim()) {
    coincidencias.value = null
    eventBus.dispatch('findbarclose', { source: null })
    return
  }
  eventBus.dispatch('find', {
    source: null,
    type: nueva ? '' : 'again',
    query: consulta.value,
    caseSensitive: false,
    entireWord: false,
    highlightAll: true,
    findPrevious: atras,
    matchDiacritics: false,
  })
}

// ── Observaciones sobre la página ────────────────────────────
function clasePorEstado(o: ObservacionDocumentoApi) {
  if (o.estado === 'resuelta') return 'obs-resuelta'
  if (o.estado === 'descartada') return 'obs-descartada'
  return o.bloqueante ? 'obs-bloqueante' : 'obs-pendiente'
}

function tieneRect(a: { x?: number; y?: number; width?: number; height?: number } | null | undefined) {
  return !!a && a.x != null && a.y != null && a.width != null && a.height != null
}

function pintarPagina(n: number) {
  const vista = visor?.getPageView(n - 1)
  if (!vista?.div) return
  let capa = vista.div.querySelector(':scope > .obs-capa') as HTMLElement | null
  if (!capa) {
    capa = document.createElement('div')
    capa.className = 'obs-capa'
    capa.setAttribute('aria-hidden', 'true')
    vista.div.appendChild(capa)
  }
  capa.replaceChildren()

  const dibujar = (a: AnclajeNuevo | NonNullable<ObservacionDocumentoApi['anclaje']>, clase: string, titulo?: string) => {
    const marca = document.createElement('div')
    marca.className = `obs-marca ${clase}`
    marca.style.left = `${a.x! * 100}%`
    marca.style.top = `${a.y! * 100}%`
    marca.style.width = `${a.ancho! * 100}%`
    marca.style.height = `${a.alto! * 100}%`
    if (titulo) marca.title = titulo
    capa!.appendChild(marca)
  }

  for (const o of props.observaciones) {
    const a = o.anclaje
    if ((a?.pagina ?? o.pagina) !== n || !tieneRect(a)) continue
    dibujar(a!, `${clasePorEstado(o)}${o.id === props.foco?.id ? ' obs-activa' : ''}`, o.detalle)
  }
  if (props.borrador?.pagina === n && tieneRect(props.borrador)) dibujar(props.borrador, 'obs-borrador')
}

function pintarTodas() {
  if (!visor) return
  for (let n = 1; n <= visor.pagesCount; n++) pintarPagina(n)
}

watch(() => [props.observaciones, props.borrador, props.foco], pintarTodas, { deep: true })

/** Lleva el documento hasta la observación y la deja a un tercio de la altura visible. */
function irAObservacion(o: ObservacionDocumentoApi) {
  const n = o.anclaje?.pagina ?? o.pagina
  if (!visor || !n) return
  visor.currentPageNumber = n
  requestAnimationFrame(() => {
    const cont = contenedor.value
    const pagina = visor.getPageView(n - 1)?.div as HTMLElement | undefined
    if (!cont || !pagina) return
    const a = o.anclaje
    const desfase = tieneRect(a) ? a!.y! * pagina.clientHeight : 0
    const arriba = pagina.getBoundingClientRect().top - cont.getBoundingClientRect().top + cont.scrollTop
    cont.scrollTo({ top: Math.max(0, arriba + desfase - cont.clientHeight / 3), behavior: 'smooth' })
  })
}

watch(
  () => props.foco,
  (f) => {
    const o = props.observaciones.find((x) => x.id === f?.id)
    if (o) irAObservacion(o)
  },
)

function saltarObservacion(delta: number) {
  const lista = ubicadas.value
  if (!lista.length) return
  const base = indiceActivo.value
  const siguiente = base < 0 ? (delta > 0 ? 0 : lista.length - 1) : (base + delta + lista.length) % lista.length
  emit('activar', lista[siguiente]!.id)
}

// ── Selección → observación ──────────────────────────────────
const referencia = (pagina: HTMLElement) =>
  (pagina.querySelector('.canvasWrapper') ?? pagina.querySelector('.textLayer')) as HTMLElement | null

function paginaDe(nodo: Node | null): HTMLElement | null {
  const el = nodo instanceof Element ? nodo : (nodo?.parentElement ?? null)
  return (el?.closest('.page') as HTMLElement | null) ?? null
}

const limitar = (n: number) => Math.min(1, Math.max(0, n))
const redondear = (n: number) => Math.round(n * 10000) / 10000

function leerSeleccion() {
  boton.value = null
  if (!props.seleccionable) return
  const sel = window.getSelection()
  if (!sel || sel.isCollapsed || !sel.rangeCount) return
  const rango = sel.getRangeAt(0)
  const pagina = paginaDe(rango.startContainer)
  if (!pagina || !contenedor.value?.contains(pagina)) return
  const base = referencia(pagina)?.getBoundingClientRect()
  const marco = envoltorio.value?.getBoundingClientRect()
  if (!base || !marco || !base.width || !base.height) return

  // Solo las cajas de texto de esa página; se descartan las de contenedores enteros.
  const cajas = Array.from(rango.getClientRects()).filter(
    (r) =>
      r.width > 1 &&
      r.height > 1 &&
      r.height < base.height * 0.5 &&
      r.left + r.width / 2 >= base.left &&
      r.left + r.width / 2 <= base.right &&
      r.top + r.height / 2 >= base.top &&
      r.top + r.height / 2 <= base.bottom,
  )
  if (!cajas.length) return

  const izq = Math.min(...cajas.map((r) => r.left))
  const arr = Math.min(...cajas.map((r) => r.top))
  const der = Math.max(...cajas.map((r) => r.right))
  const aba = Math.max(...cajas.map((r) => r.bottom))
  const x = limitar((izq - base.left) / base.width)
  const y = limitar((arr - base.top) / base.height)
  const cita = sel.toString().replace(/\s+/g, ' ').trim().slice(0, 1000)

  const ultima = cajas[cajas.length - 1]!
  boton.value = {
    left: Math.max(4, Math.min(ultima.right - marco.left, marco.width - 120)),
    top: Math.max(4, ultima.bottom - marco.top + 6),
    anclaje: {
      pagina: Number(pagina.dataset.pageNumber),
      cita: cita || undefined,
      x: redondear(x),
      y: redondear(y),
      ancho: redondear(limitar((der - base.left) / base.width) - x),
      alto: redondear(limitar((aba - base.top) / base.height) - y),
    },
  }
}

function comentarSeleccion() {
  if (!boton.value) return
  emit('comentar', boton.value.anclaje)
  window.getSelection()?.removeAllRanges()
  boton.value = null
}

function comentarPagina() {
  emit('comentar', { pagina: paginaActual.value })
}

/** Clic sobre una zona observada: activa la observación (si no se está seleccionando texto). */
function alHacerClic(e: MouseEvent) {
  if (window.getSelection()?.isCollapsed === false) return
  const pagina = paginaDe(e.target as Node)
  const base = pagina && referencia(pagina)?.getBoundingClientRect()
  if (!pagina || !base) return
  const n = Number(pagina.dataset.pageNumber)
  const nx = (e.clientX - base.left) / base.width
  const ny = (e.clientY - base.top) / base.height
  const acierto = props.observaciones
    .filter((o) => {
      const a = o.anclaje
      return (
        (a?.pagina ?? o.pagina) === n &&
        tieneRect(a) &&
        nx >= a!.x! &&
        nx <= a!.x! + a!.ancho! &&
        ny >= a!.y! &&
        ny <= a!.y! + a!.alto!
      )
    })
    .sort((a, b) => a.anclaje!.ancho! * a.anclaje!.alto! - b.anclaje!.ancho! * b.anclaje!.alto!)[0]
  if (acierto) emit('activar', acierto.id)
}

// ── Teclado ──────────────────────────────────────────────────
function alTeclear(e: KeyboardEvent) {
  const t = e.target as HTMLElement
  const escribiendo = t.matches('input, textarea, select, [contenteditable="true"]')
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'f') {
    e.preventDefault()
    abrirBusqueda()
    return
  }
  if (escribiendo || e.ctrlKey || e.metaKey || e.altKey) return
  if (e.key === 'j') saltarObservacion(1)
  else if (e.key === 'k') saltarObservacion(-1)
  else if (e.key === 'c' && boton.value) {
    e.preventDefault()
    comentarSeleccion()
  }
}
</script>

<template>
  <div
    ref="envoltorio"
    class="relative flex min-h-0 flex-col overflow-hidden rounded-xl border border-border-subtle bg-surface-2"
    tabindex="0"
    aria-label="Visor del documento. J y K pasan entre observaciones; Ctrl+F busca."
    @keydown="alTeclear"
  >
    <!-- Barra de herramientas -->
    <div class="flex shrink-0 flex-wrap items-center gap-1 border-b border-border-subtle bg-surface px-2 py-1.5">
      <UiIconButton size="sm" icon="chevron-up" label="Página anterior" :disabled="paginaActual <= 1" @click="cambiarPagina(-1)" />
      <UiIconButton size="sm" icon="chevron-down" label="Página siguiente" :disabled="paginaActual >= paginas" @click="cambiarPagina(1)" />
      <label class="flex items-center gap-1 text-[12.5px] text-text-muted">
        <input
          :value="paginaActual"
          type="number"
          min="1"
          :max="paginas || undefined"
          aria-label="Número de página"
          class="h-7 w-12 rounded-md border border-border bg-surface px-1.5 text-center text-[12.5px] text-text"
          @change="irAPagina(Number(($event.target as HTMLInputElement).value))"
          @keydown.enter="irAPagina(Number(($event.target as HTMLInputElement).value))"
        />
        / {{ paginas || '–' }}
      </label>

      <span class="mx-1 h-5 w-px bg-border" />

      <UiIconButton size="sm" icon="minus" label="Alejar" @click="zoom(1 / 1.15)" />
      <select
        :value="modoZoom"
        aria-label="Zoom"
        class="h-7 rounded-md border border-border bg-surface px-1.5 text-[12.5px] text-text"
        @change="elegirZoom(($event.target as HTMLSelectElement).value)"
      >
        <option v-for="o in opcionesZoom" :key="o.v" :value="o.v">{{ o.t }}</option>
      </select>
      <UiIconButton size="sm" icon="plus" label="Acercar" @click="zoom(1.15)" />

      <span class="mx-1 h-5 w-px bg-border" />

      <UiIconButton size="sm" icon="search" label="Buscar en el documento (Ctrl+F)" @click="buscando ? cerrarBusqueda() : abrirBusqueda()" />

      <div v-if="ubicadas.length" class="ml-auto flex items-center gap-1">
        <span class="hidden text-[12px] text-text-muted sm:inline">
          {{ indiceActivo >= 0 ? indiceActivo + 1 : '–' }} / {{ ubicadas.length }} obs.
        </span>
        <UiIconButton size="sm" icon="chevron-left" label="Observación anterior (K)" @click="saltarObservacion(-1)" />
        <UiIconButton size="sm" icon="chevron-right" label="Observación siguiente (J)" @click="saltarObservacion(1)" />
      </div>
      <UiButton
        v-if="seleccionable"
        :class="ubicadas.length ? '' : 'ml-auto'"
        variant="secondary"
        size="sm"
        icon="message-square"
        @click="comentarPagina"
      >
        Comentar pág. {{ paginaActual }}
      </UiButton>
    </div>

    <!-- Búsqueda -->
    <form
      v-if="buscando"
      class="flex shrink-0 items-center gap-2 border-b border-border-subtle bg-surface px-2 py-1.5"
      @submit.prevent="buscar(false, true)"
    >
      <UiIcon name="search" :size="14" class="text-text-subtle" />
      <input
        ref="campoBusqueda"
        v-model="consulta"
        type="search"
        placeholder="Buscar en el documento…"
        aria-label="Buscar en el documento"
        class="h-7 min-w-0 flex-1 rounded-md border border-border bg-surface px-2 text-[12.5px] text-text"
        @keydown.enter.exact.prevent="buscar(false, !coincidencias)"
        @keydown.enter.shift.prevent="buscar(true)"
        @keydown.esc.prevent="cerrarBusqueda"
        @input="buscar(false, true)"
      />
      <span v-if="coincidencias" class="text-[12px] text-text-muted">
        {{ coincidencias.total ? `${coincidencias.actual} de ${coincidencias.total}` : 'Sin resultados' }}
      </span>
      <UiIconButton size="sm" icon="chevron-up" label="Coincidencia anterior" @click="buscar(true)" />
      <UiIconButton size="sm" icon="chevron-down" label="Coincidencia siguiente" @click="buscar(false)" />
      <UiIconButton size="sm" icon="x" label="Cerrar búsqueda" @click="cerrarBusqueda" />
    </form>

    <div class="relative min-h-0 flex-1">
      <!-- pdf.js exige un contenedor absoluto con scroll y un hijo `.pdfViewer` -->
      <div
        ref="contenedor"
        class="absolute inset-0 overflow-auto"
        @pointerup="leerSeleccion"
        @keyup="leerSeleccion"
        @scroll.passive="boton = null"
        @click="alHacerClic"
      >
        <div ref="visorEl" class="pdfViewer" />
      </div>

      <div v-if="cargando" class="absolute inset-0 grid place-items-center bg-surface-2">
        <UiSpinner />
      </div>

      <UiButton
        v-if="boton"
        class="absolute z-10 shadow-lg"
        :style="{ left: `${boton.left}px`, top: `${boton.top}px` }"
        size="sm"
        icon="message-square"
        @mousedown.prevent
        @click="comentarSeleccion"
      >
        Comentar
      </UiButton>
    </div>
  </div>
</template>

<style>
/* Capa de observaciones: creada con DOM porque vive dentro de las páginas de pdf.js. */
.obs-capa {
  position: absolute;
  inset: 0;
  pointer-events: none;
  z-index: 1;
}
.obs-marca {
  position: absolute;
  border-radius: 2px;
  mix-blend-mode: multiply;
  border-bottom: 2px solid transparent;
}
.obs-pendiente {
  background: rgba(250, 204, 21, 0.38);
  border-bottom-color: rgb(202, 138, 4);
}
.obs-bloqueante {
  background: rgba(248, 113, 113, 0.34);
  border-bottom-color: rgb(220, 38, 38);
}
.obs-resuelta {
  background: rgba(74, 222, 128, 0.28);
  border-bottom-color: rgb(22, 163, 74);
}
.obs-descartada {
  background: rgba(161, 161, 170, 0.28);
  border-bottom-color: rgb(113, 113, 122);
}
.obs-borrador {
  background: rgba(59, 130, 246, 0.18);
  border: 2px dashed rgb(37, 99, 235);
  mix-blend-mode: normal;
}
.obs-activa {
  outline: 2px solid rgb(37, 99, 235);
  outline-offset: 1px;
  animation: obs-pulso 1.2s ease-out 2;
}
@keyframes obs-pulso {
  0% {
    box-shadow: 0 0 0 0 rgba(37, 99, 235, 0.55);
  }
  100% {
    box-shadow: 0 0 0 10px rgba(37, 99, 235, 0);
  }
}
@media (prefers-reduced-motion: reduce) {
  .obs-activa {
    animation: none;
  }
}
</style>
