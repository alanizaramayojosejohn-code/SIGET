<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import type { AnclajeNuevo, ObservacionDocumentoApi } from '@/models/documento.model'
import { UiButton, UiIcon, UiIconButton } from '@/ui'

/**
 * Vista de un DOCX ya convertido a HTML (mammoth). No tiene páginas: las observaciones se anclan al
 * texto citado, y se resaltan con la API de resaltados de CSS (sin tocar el HTML).
 * La posición relativa de la cita en el documento (`y`, 0–1) desempata cuando el texto se repite.
 */
const props = defineProps<{
  html: string
  observaciones: ObservacionDocumentoApi[]
  seleccionable?: boolean
  foco?: { id: string; n: number } | null
  /** Anclaje de la observación que se está redactando: se resalta como borrador. */
  borrador?: AnclajeNuevo | null
}>()

const emit = defineEmits<{
  comentar: [AnclajeNuevo]
  activar: [string]
}>()

const contenedor = ref<HTMLDivElement | null>(null)
const contenido = ref<HTMLElement | null>(null)
const envoltorio = ref<HTMLDivElement | null>(null)
const boton = ref<{ left: number; top: number; anclaje: AnclajeNuevo } | null>(null)

const soportaResaltados = typeof CSS !== 'undefined' && 'highlights' in CSS && typeof Highlight !== 'undefined'

// ── Texto del documento, normalizado y con equivalencia hacia los nodos reales ─────────
interface Mapa {
  texto: string
  nodos: Text[]
  posiciones: number[]
}
let mapa: Mapa = { texto: '', nodos: [], posiciones: [] }

const normalizar = (s: string) => s.replace(/\s+/g, ' ').trim()

function construirMapa() {
  const raiz = contenido.value
  const nuevo: Mapa = { texto: '', nodos: [], posiciones: [] }
  if (!raiz) return (mapa = nuevo)
  const recorrido = document.createTreeWalker(raiz, NodeFilter.SHOW_TEXT)
  let bloquePrevio: Element | null = null
  let previo: Text | null = null
  let espacio = true
  for (let nodo = recorrido.nextNode() as Text | null; nodo; nodo = recorrido.nextNode() as Text | null) {
    const bloque = nodo.parentElement?.closest('p,li,td,th,h1,h2,h3,h4,h5,h6,div') ?? null
    // Entre bloques (párrafos, celdas…) el navegador separa el texto seleccionado con un salto: aquí, con un espacio.
    if (previo && bloque !== bloquePrevio && !espacio) {
      nuevo.texto += ' '
      nuevo.nodos.push(previo)
      nuevo.posiciones.push(previo.length)
      espacio = true
    }
    bloquePrevio = bloque
    const dato = nodo.data
    for (let i = 0; i < dato.length; i++) {
      if (/\s/.test(dato[i]!)) {
        if (espacio) continue
        nuevo.texto += ' '
        espacio = true
      } else {
        nuevo.texto += dato[i]
        espacio = false
      }
      nuevo.nodos.push(nodo)
      nuevo.posiciones.push(i)
    }
    previo = nodo
  }
  mapa = nuevo
}

/** Ocurrencia de la cita más cercana a la posición relativa guardada (la primera si no hay). */
function localizar(cita: string, relativa?: number | null): { rango: Range; inicio: number } | null {
  const buscada = normalizar(cita)
  if (buscada.length < 3 || !mapa.texto) return null
  const ocurrencias: number[] = []
  for (let i = mapa.texto.indexOf(buscada); i >= 0; i = mapa.texto.indexOf(buscada, i + 1)) ocurrencias.push(i)
  if (!ocurrencias.length) return null
  const objetivo = (relativa ?? 0) * mapa.texto.length
  const inicio = ocurrencias.reduce((a, b) => (Math.abs(b - objetivo) < Math.abs(a - objetivo) ? b : a))
  const fin = inicio + buscada.length - 1
  const rango = document.createRange()
  rango.setStart(mapa.nodos[inicio]!, mapa.posiciones[inicio]!)
  rango.setEnd(mapa.nodos[fin]!, mapa.posiciones[fin]! + 1)
  return { rango, inicio }
}

// ── Observaciones localizadas en el texto ────────────────────
interface Ubicada {
  obs: ObservacionDocumentoApi
  rango: Range
  inicio: number
}
const ubicadas = shallowRef<Ubicada[]>([])

function localizarTodas() {
  const lista: Ubicada[] = []
  for (const o of props.observaciones) {
    if (!o.anclaje?.cita) continue
    const hallada = localizar(o.anclaje.cita, o.anclaje.y)
    if (hallada) lista.push({ obs: o, ...hallada })
  }
  ubicadas.value = lista.sort((a, b) => a.inicio - b.inicio)
  pintar()
}

const indiceActivo = computed(() => ubicadas.value.findIndex((u) => u.obs.id === props.foco?.id))

const NOMBRES = ['pendiente', 'bloqueante', 'resuelta', 'descartada', 'activa', 'borrador'] as const

function claseDe(o: ObservacionDocumentoApi) {
  if (o.estado === 'resuelta') return 'resuelta'
  if (o.estado === 'descartada') return 'descartada'
  return o.bloqueante ? 'bloqueante' : 'pendiente'
}

function pintar() {
  if (!soportaResaltados) return
  const grupos = Object.fromEntries(NOMBRES.map((n) => [n, [] as Range[]])) as Record<(typeof NOMBRES)[number], Range[]>
  for (const u of ubicadas.value) (u.obs.id === props.foco?.id ? grupos.activa : grupos[claseDe(u.obs)]).push(u.rango)
  if (props.borrador?.cita) {
    const b = localizar(props.borrador.cita, props.borrador.y)
    if (b) grupos.borrador.push(b.rango)
  }
  for (const n of NOMBRES) {
    if (grupos[n].length) CSS.highlights.set(`obs-d-${n}`, new Highlight(...grupos[n]))
    else CSS.highlights.delete(`obs-d-${n}`)
  }
}

function limpiarResaltados() {
  if (soportaResaltados) for (const n of NOMBRES) CSS.highlights.delete(`obs-d-${n}`)
}

async function reconstruir() {
  await nextTick()
  construirMapa()
  localizarTodas()
}

onMounted(reconstruir)
onBeforeUnmount(limpiarResaltados)
watch(() => props.html, reconstruir)
watch(() => props.observaciones, localizarTodas, { deep: true })
watch(() => [props.borrador, props.foco], pintar, { deep: true })

function irA(u: Ubicada) {
  const cont = contenedor.value
  if (!cont) return
  const caja = u.rango.getBoundingClientRect()
  const arriba = caja.top - cont.getBoundingClientRect().top + cont.scrollTop
  cont.scrollTo({ top: Math.max(0, arriba - cont.clientHeight / 3), behavior: 'smooth' })
}

watch(
  () => props.foco,
  (f) => {
    const u = ubicadas.value.find((x) => x.obs.id === f?.id)
    if (u) irA(u)
  },
)

function saltarObservacion(delta: number) {
  const lista = ubicadas.value
  if (!lista.length) return
  const base = indiceActivo.value
  const siguiente = base < 0 ? (delta > 0 ? 0 : lista.length - 1) : (base + delta + lista.length) % lista.length
  emit('activar', lista[siguiente]!.obs.id)
}

// ── Selección → observación ──────────────────────────────────
function leerSeleccion() {
  boton.value = null
  if (!props.seleccionable) return
  const sel = window.getSelection()
  if (!sel || sel.isCollapsed || !sel.rangeCount || !contenido.value) return
  const rango = sel.getRangeAt(0)
  if (!contenido.value.contains(rango.commonAncestorContainer)) return
  const cita = normalizar(sel.toString()).slice(0, 1000)
  if (cita.length < 3) return

  // Posición relativa del inicio de la selección dentro del texto (para desempatar citas repetidas).
  let inicio = mapa.nodos.findIndex((n, i) => n === rango.startContainer && mapa.posiciones[i]! >= rango.startOffset)
  if (inicio < 0) inicio = Math.max(0, mapa.texto.indexOf(cita))
  const relativa = mapa.texto.length ? Math.round((inicio / mapa.texto.length) * 10000) / 10000 : 0

  const marco = envoltorio.value?.getBoundingClientRect()
  const cajas = Array.from(rango.getClientRects()).filter((r) => r.width > 1 && r.height > 1)
  const ultima = cajas[cajas.length - 1]
  if (!marco || !ultima) return
  boton.value = {
    left: Math.max(4, Math.min(ultima.right - marco.left, marco.width - 120)),
    top: Math.max(4, ultima.bottom - marco.top + 6),
    anclaje: { cita: cita, y: relativa },
  }
}

function comentarSeleccion() {
  if (!boton.value) return
  emit('comentar', boton.value.anclaje)
  window.getSelection()?.removeAllRanges()
  boton.value = null
}

/** Punto del texto bajo el cursor, con la API que tenga el navegador. */
function puntoBajo(e: MouseEvent): { nodo: Node; desfase: number } | null {
  const d = document as Document & {
    caretPositionFromPoint?: (x: number, y: number) => { offsetNode: Node; offset: number } | null
    caretRangeFromPoint?: (x: number, y: number) => Range | null
  }
  if (d.caretPositionFromPoint) {
    const p = d.caretPositionFromPoint(e.clientX, e.clientY)
    return p ? { nodo: p.offsetNode, desfase: p.offset } : null
  }
  const r = d.caretRangeFromPoint?.(e.clientX, e.clientY)
  return r ? { nodo: r.startContainer, desfase: r.startOffset } : null
}

/** Clic sobre texto observado: activa la observación (si no se está seleccionando). */
function alHacerClic(e: MouseEvent) {
  if (window.getSelection()?.isCollapsed === false) return
  const punto = puntoBajo(e)
  if (!punto) return
  const acierto = ubicadas.value
    .filter((u) => {
      try {
        return u.rango.isPointInRange(punto.nodo, punto.desfase)
      } catch {
        return false
      }
    })
    .sort((a, b) => a.rango.toString().length - b.rango.toString().length)[0]
  if (acierto) emit('activar', acierto.obs.id)
}

function alTeclear(e: KeyboardEvent) {
  const t = e.target as HTMLElement
  if (t.matches('input, textarea, select, [contenteditable="true"]') || e.ctrlKey || e.metaKey || e.altKey) return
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
    aria-label="Documento de Word. J y K pasan entre observaciones."
    @keydown="alTeclear"
  >
    <div class="flex shrink-0 flex-wrap items-center gap-2 border-b border-border-subtle bg-surface px-3 py-1.5">
      <UiIcon name="file-text" :size="14" class="text-text-subtle" />
      <span class="text-[12px] text-text-muted">
        Documento de Word · <template v-if="seleccionable">selecciona texto para comentar</template><template v-else>vista sin páginas</template>
      </span>
      <div v-if="ubicadas.length" class="ml-auto flex items-center gap-1">
        <span class="hidden text-[12px] text-text-muted sm:inline">
          {{ indiceActivo >= 0 ? indiceActivo + 1 : '–' }} / {{ ubicadas.length }} obs.
        </span>
        <UiIconButton size="sm" icon="chevron-left" label="Observación anterior (K)" @click="saltarObservacion(-1)" />
        <UiIconButton size="sm" icon="chevron-right" label="Observación siguiente (J)" @click="saltarObservacion(1)" />
      </div>
    </div>

    <div class="relative min-h-0 flex-1">
      <div
        ref="contenedor"
        class="absolute inset-0 overflow-auto bg-white"
        @pointerup="leerSeleccion"
        @keyup="leerSeleccion"
        @scroll.passive="boton = null"
        @click="alHacerClic"
      >
        <!-- eslint-disable-next-line vue/no-v-html: HTML generado por mammoth a partir del archivo, sin scripts -->
        <article ref="contenido" class="docx-preview mx-auto max-w-3xl p-8 text-[13px] leading-relaxed text-neutral-900" v-html="html" />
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

<style scoped>
.docx-preview :deep(img) {
  max-width: 100%;
  height: auto;
}
.docx-preview :deep(table) {
  width: 100%;
  border-collapse: collapse;
}
.docx-preview :deep(td),
.docx-preview :deep(th) {
  border: 1px solid #d4d4d4;
  padding: 4px 8px;
}
.docx-preview :deep(h1) {
  font-size: 1.6em;
  font-weight: 700;
}
.docx-preview :deep(h2) {
  font-size: 1.3em;
  font-weight: 700;
}
.docx-preview :deep(h3) {
  font-size: 1.1em;
  font-weight: 700;
}
.docx-preview :deep(p) {
  margin-block: 0.6em;
}
</style>

<style>
/* Resaltados sobre el texto: la API de CSS no modifica el HTML del documento. */
::highlight(obs-d-pendiente) {
  background-color: rgba(250, 204, 21, 0.5);
}
::highlight(obs-d-bloqueante) {
  background-color: rgba(248, 113, 113, 0.45);
}
::highlight(obs-d-resuelta) {
  background-color: rgba(74, 222, 128, 0.4);
}
::highlight(obs-d-descartada) {
  background-color: rgba(161, 161, 170, 0.35);
}
::highlight(obs-d-activa) {
  background-color: rgba(59, 130, 246, 0.4);
  text-decoration: underline;
  text-decoration-color: rgb(37, 99, 235);
  text-decoration-thickness: 2px;
}
::highlight(obs-d-borrador) {
  background-color: rgba(59, 130, 246, 0.22);
  text-decoration: underline dashed rgb(37, 99, 235);
}
</style>
