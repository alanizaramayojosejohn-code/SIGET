<script setup lang="ts">
import { guardarArchivo } from '@/lib/archivos'
import { computed, nextTick, onBeforeUnmount, ref, shallowRef, watch } from 'vue'
import DocxVisor from '@/components/documento/DocxVisor.vue'
import PdfVisor from '@/components/documento/PdfVisor.vue'
import { mensajeErrorApi } from '@/lib/mensajeErrorApi'
import type { AnclajeNuevo, AvanceApi } from '@/models/documento.model'
import { useDocumentosStore } from '@/stores/documentos'
import { UiAlert, UiBadge, UiButton, UiCheckbox, UiIcon, UiInput, UiSpinner, UiTextarea, useToast } from '@/ui'

/**
 * Visor + redactor de observaciones. Ocupa el alto del contenedor (`h-full`):
 * quien lo use debe darle una altura.
 */
const props = defineProps<{
  archivo: AvanceApi | null
  puedeObservar?: boolean
  /** Observación a enfocar en el documento (un objeto nuevo vuelve a llevar el visor hasta ella). */
  foco?: { id: string; n: number } | null
}>()

const emit = defineEmits<{
  observar: [
    {
      detalle: string
      pagina?: number
      cita?: string
      bloqueante: boolean
      x?: number
      y?: number
      width?: number
      height?: number
    },
  ]
  activar: [string]
}>()

const store = useDocumentosStore()
const toast = useToast()

const cargando = ref(false)
const error = ref('')
const urlPdf = ref('')
/** PDF en memoria para pdf.js; si el visor falla se cae al visor nativo del navegador. */
const datosPdf = shallowRef<ArrayBuffer | null>(null)
const visorNativo = ref(false)
const htmlDocx = ref('')
const tipo = ref<'pdf' | 'docx' | 'otro'>('otro')

/** Formulario de observación. */
const detalle = ref('')
const pagina = ref<string>('')
const cita = ref('')
const bloqueante = ref(true)
const enviando = ref(false)
const componiendo = ref(false)
const conAnclaje = ref(false)
/** Zona del documento elegida con el visor (selección de texto o página). */
const anclaje = ref<AnclajeNuevo | null>(null)
const campoObservacion = ref<InstanceType<typeof UiTextarea> | null>(null)

/** Motivos frecuentes: agregan un encabezado al texto para escribir más rápido. */
const motivos = ['Falta referencia', 'Redacción', 'Metodología', 'Formato', 'Ortografía']

const nombre = computed(() => props.archivo?.nombreOriginal ?? '')
const version = computed(() => props.archivo?.version ?? 0)
const claveBorrador = computed(() => (props.archivo ? `observacion-borrador:${props.archivo.id}` : ''))

function agregarMotivo(motivo: string) {
  const actual = detalle.value.trim()
  detalle.value = actual ? `${actual}\n${motivo}: ` : `${motivo}: `
}

/** El borrador sobrevive a ocultar el redactor o recargar; se descarta al enviar. */
watch([detalle, pagina, cita], () => {
  if (!claveBorrador.value) return
  if (!detalle.value && !pagina.value && !cita.value) sessionStorage.removeItem(claveBorrador.value)
  else {
    sessionStorage.setItem(
      claveBorrador.value,
      JSON.stringify({ detalle: detalle.value, pagina: pagina.value, cita: cita.value }),
    )
  }
})

function restaurarBorrador() {
  detalle.value = ''
  pagina.value = ''
  cita.value = ''
  componiendo.value = false
  conAnclaje.value = false
  anclaje.value = null
  if (!claveBorrador.value) return
  try {
    const guardado = JSON.parse(sessionStorage.getItem(claveBorrador.value) ?? 'null')
    if (!guardado) return
    detalle.value = guardado.detalle ?? ''
    pagina.value = guardado.pagina ?? ''
    cita.value = guardado.cita ?? ''
    componiendo.value = true
    conAnclaje.value = !!(pagina.value || cita.value)
  } catch {
    sessionStorage.removeItem(claveBorrador.value)
  }
}

function limpiar() {
  if (urlPdf.value) URL.revokeObjectURL(urlPdf.value)
  urlPdf.value = ''
  datosPdf.value = null
  visorNativo.value = false
  htmlDocx.value = ''
  error.value = ''
}

let cargaActual = 0

async function cargarArchivo(archivo: AvanceApi | null) {
  const carga = ++cargaActual
  limpiar()
  if (!archivo) return
  cargando.value = true
  try {
    if (archivo.tipoMime === 'application/pdf') {
      tipo.value = 'pdf'
      const datos = await (await store.descargarAvance(archivo.id)).arrayBuffer()
      if (carga === cargaActual) datosPdf.value = datos
    } else if (archivo.tipoMime.includes('wordprocessingml')) {
      tipo.value = 'docx'
      const blob = await store.descargarAvance(archivo.id)
      const mammoth = await import('mammoth/mammoth.browser.js')
      const resultado = await mammoth.convertToHtml({ arrayBuffer: await blob.arrayBuffer() })
      if (carga === cargaActual) htmlDocx.value = resultado.value
    } else {
      tipo.value = 'otro'
    }
  } catch (e) {
    error.value = mensajeErrorApi(e, 'No se pudo abrir el documento.')
  } finally {
    if (carga === cargaActual) cargando.value = false
  }
}

watch(
  () => props.archivo?.id,
  () => {
    restaurarBorrador()
    cargarArchivo(props.archivo)
  },
  { immediate: true },
)

onBeforeUnmount(limpiar)

async function descargar() {
  if (!props.archivo) return
  try {
    guardarArchivo(await store.descargarAvance(props.archivo.id), props.archivo.nombreOriginal)
  } catch (e) {
    toast.error('No se pudo descargar', { description: mensajeErrorApi(e) })
  }
}

/** pdf.js no pudo abrir el archivo: se usa el visor del navegador (sin anclaje por selección). */
function usarVisorNativo() {
  if (!datosPdf.value) return
  urlPdf.value = URL.createObjectURL(new Blob([datosPdf.value], { type: 'application/pdf' }))
  visorNativo.value = true
}

/** El revisor eligió una zona en el visor: se abre el redactor con el anclaje ya rellenado. */
async function comentarZona(zona: AnclajeNuevo) {
  anclaje.value = zona
  pagina.value = zona.pagina ? String(zona.pagina) : ''
  cita.value = zona.cita ?? ''
  conAnclaje.value = true
  componiendo.value = true
  await nextTick()
  const campo = (campoObservacion.value?.$el as HTMLElement | undefined)?.querySelector('textarea')
  campo?.focus()
}

function quitarAnclaje() {
  anclaje.value = null
  pagina.value = ''
  cita.value = ''
}

/** El rectángulo solo vale mientras la página siga siendo la elegida en el visor. */
const rectangulo = computed(() => {
  const a = anclaje.value
  if (!a || a.x == null || Number(pagina.value) !== a.pagina) return null
  return a
})

/** Anclaje por cita en un DOCX: la cita sigue vigente mientras no se edite. */
const posicionEnTexto = computed(() => {
  const a = anclaje.value
  return a && a.pagina == null && a.x == null && a.cita && cita.value.trim() === a.cita ? a.y : undefined
})

function agregarObservacion() {
  const texto = detalle.value.trim()
  if (texto.length < 3 || enviando.value) return
  enviando.value = true
  try {
    const numero = pagina.value ? Number(pagina.value) : undefined
    emit('observar', {
      detalle: texto,
      pagina: numero && numero > 0 ? numero : undefined,
      cita: cita.value.trim() || undefined,
      bloqueante: bloqueante.value,
      x: rectangulo.value?.x,
      // En un DOCX no hay rectángulo: `y` guarda la posición relativa de la cita en el texto (0–1).
      y: rectangulo.value?.y ?? posicionEnTexto.value,
      width: rectangulo.value?.ancho,
      height: rectangulo.value?.alto,
    })
    anclaje.value = null
    detalle.value = ''
    pagina.value = ''
    cita.value = ''
    bloqueante.value = true
    conAnclaje.value = false
    componiendo.value = false
  } finally {
    enviando.value = false
  }
}
</script>

<template>
  <div class="flex h-full min-h-0 flex-col gap-3">
    <div class="flex flex-wrap items-center gap-2">
      <UiIcon name="file-text" :size="16" class="text-text-muted" />
      <span class="min-w-0 flex-1 truncate text-[13.5px] font-medium text-text">{{ nombre || 'Sin documento' }}</span>
      <UiBadge v-if="version" size="sm" tone="neutral">v{{ version }}</UiBadge>
      <UiButton v-if="archivo" variant="ghost" size="sm" icon="download" @click="descargar">Descargar</UiButton>
    </div>

    <div
      v-if="cargando"
      class="grid min-h-64 flex-1 place-items-center rounded-xl border border-border-subtle bg-surface-2"
    >
      <UiSpinner />
    </div>

    <UiAlert v-else-if="error" tone="danger" icon="alert-triangle" title="No se pudo mostrar el documento">
      {{ error }}
    </UiAlert>

    <div
      v-else-if="!archivo"
      class="grid min-h-64 flex-1 place-items-center rounded-xl border border-dashed border-border-subtle bg-surface-2 text-center"
    >
      <div class="flex flex-col items-center gap-2 text-text-subtle">
        <UiIcon name="file-text" :size="28" />
        <p class="text-[13px]">Selecciona una versión para verla aquí.</p>
      </div>
    </div>

    <template v-else>
      <PdfVisor
        v-if="tipo === 'pdf' && datosPdf && !visorNativo"
        :key="archivo.id"
        class="min-h-64 flex-1"
        :datos="datosPdf"
        :observaciones="archivo.observaciones"
        :seleccionable="puedeObservar"
        :foco="foco"
        :borrador="rectangulo"
        @comentar="comentarZona"
        @activar="emit('activar', $event)"
        @fallo="usarVisorNativo"
      />

      <iframe
        v-else-if="tipo === 'pdf' && visorNativo"
        :src="urlPdf"
        title="Visor del documento"
        class="min-h-64 w-full flex-1 rounded-xl border border-border-subtle bg-white"
      />

      <DocxVisor
        v-else-if="tipo === 'docx'"
        class="min-h-64 flex-1"
        :html="htmlDocx"
        :observaciones="archivo.observaciones"
        :seleccionable="puedeObservar"
        :foco="foco"
        :borrador="anclaje"
        @comentar="comentarZona"
        @activar="emit('activar', $event)"
      />

      <UiAlert v-else tone="info" icon="download" title="Vista previa no disponible">
        Este formato no se puede mostrar en el navegador. Descárgalo para revisarlo.
      </UiAlert>

      <!-- Redactor: colapsado es una sola barra y no empuja el documento fuera de pantalla -->
      <div v-if="puedeObservar" class="shrink-0">
        <button
          v-if="!componiendo"
          type="button"
          class="flex w-full items-center gap-2 rounded-xl border border-dashed border-border bg-surface-2 px-4 py-2.5 text-left text-[13px] font-medium text-text-muted transition-colors hover:border-primary hover:text-text"
          @click="componiendo = true"
        >
          <UiIcon name="message-square" :size="15" />
          Nueva observación
        </button>

        <form
          v-else
          class="flex max-h-[55vh] flex-col gap-3 overflow-y-auto rounded-xl border border-border-subtle bg-surface-2 p-4"
          @submit.prevent="agregarObservacion"
          @keydown.ctrl.enter.prevent="agregarObservacion"
          @keydown.meta.enter.prevent="agregarObservacion"
        >
          <div class="flex items-center gap-2">
            <p class="flex-1 text-[13px] font-semibold text-text">Nueva observación</p>
            <UiButton type="button" variant="ghost" size="sm" icon="x" @click="componiendo = false">Ocultar</UiButton>
          </div>

          <div class="flex flex-wrap gap-1.5">
            <button
              v-for="motivo in motivos"
              :key="motivo"
              type="button"
              class="rounded-full border border-border bg-surface px-2.5 py-0.5 text-[12px] text-text-muted transition-colors hover:border-primary hover:text-text"
              @click="agregarMotivo(motivo)"
            >
              {{ motivo }}
            </button>
          </div>

          <UiTextarea
            ref="campoObservacion"
            v-model="detalle"
            label="Observación"
            :hint="componiendo && !anclaje ? 'Indica qué debe corregirse. Selecciona texto en el documento para anclarla.' : 'Indica qué debe corregirse.'"
            :rows="3"
            :maxlength="1000"
            required
          />

          <div
            v-if="anclaje"
            class="flex items-start gap-2 rounded-lg border border-primary/30 bg-primary-soft px-3 py-2 text-[12.5px] text-primary-soft-fg"
          >
            <UiIcon name="map-pin" :size="14" class="mt-0.5 shrink-0" />
            <p class="min-w-0 flex-1">
              <span class="font-medium">{{ anclaje.pagina ? `Anclada en la página ${anclaje.pagina}` : 'Anclada al texto' }}</span>
              <span v-if="anclaje.cita" class="mt-0.5 block truncate italic">“{{ anclaje.cita }}”</span>
            </p>
            <button type="button" class="shrink-0 font-medium underline-offset-2 hover:underline" @click="quitarAnclaje">Quitar</button>
          </div>

          <div>
            <button
              type="button"
              class="inline-flex items-center gap-1.5 text-[12.5px] font-medium text-text-muted hover:text-text"
              :aria-expanded="conAnclaje"
              @click="conAnclaje = !conAnclaje"
            >
              <UiIcon :name="conAnclaje ? 'chevron-down' : 'chevron-right'" :size="14" />
              <UiIcon name="map-pin" :size="13" />
              Anclar al documento <span class="font-normal text-text-subtle">(opcional)</span>
            </button>
            <div v-if="conAnclaje" class="mt-2 grid gap-3 sm:grid-cols-[8rem_1fr]">
              <UiInput v-model="pagina" type="number" min="1" label="Página" />
              <UiInput v-model="cita" label="Texto citado" :maxlength="1000" />
            </div>
          </div>

          <div class="flex flex-wrap items-center justify-between gap-3">
            <UiCheckbox v-model="bloqueante" label="Bloqueante (impide aprobar la etapa)" />
            <div class="flex items-center gap-2">
              <span class="hidden text-[11px] text-text-subtle sm:inline">Ctrl + Enter para enviar</span>
              <UiButton type="submit" size="sm" icon="message-square" :disabled="detalle.trim().length < 3" :loading="enviando">
                Agregar
              </UiButton>
            </div>
          </div>
        </form>
      </div>
    </template>
  </div>
</template>
