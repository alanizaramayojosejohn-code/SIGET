<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { apiErrorMessage } from '@/lib/apiErrorMessage'
import { guardarArchivo } from '@/lib/tesis-api'
import type { AvanceApi } from '@/models/documento.model'
import { useDocumentosStore } from '@/stores/documentos'
import { UiAlert, UiBadge, UiButton, UiCheckbox, UiIcon, UiInput, UiSpinner, UiTextarea, useToast } from '@/ui'

const props = defineProps<{
  archivo: AvanceApi | null
  puedeObservar?: boolean
}>()

const emit = defineEmits<{
  observar: [{ detalle: string; pagina?: number; cita?: string; bloqueante: boolean }]
}>()

const store = useDocumentosStore()
const toast = useToast()

const cargando = ref(false)
const error = ref('')
const urlPdf = ref('')
const htmlDocx = ref('')
const tipo = ref<'pdf' | 'docx' | 'otro'>('otro')

/** Formulario de observación anclada. */
const detalle = ref('')
const pagina = ref<string>('')
const cita = ref('')
const bloqueante = ref(true)
const enviando = ref(false)

const nombre = computed(() => props.archivo?.originalName ?? '')
const version = computed(() => props.archivo?.version ?? 0)

function limpiar() {
  if (urlPdf.value) URL.revokeObjectURL(urlPdf.value)
  urlPdf.value = ''
  htmlDocx.value = ''
  error.value = ''
}

async function cargarArchivo(archivo: AvanceApi | null) {
  limpiar()
  if (!archivo) return
  cargando.value = true
  try {
    const blob = await store.descargarAvance(archivo.id)
    if (archivo.mimeType === 'application/pdf') {
      tipo.value = 'pdf'
      urlPdf.value = URL.createObjectURL(new Blob([blob], { type: 'application/pdf' }))
    } else if (archivo.mimeType.includes('wordprocessingml')) {
      tipo.value = 'docx'
      const mammoth = await import('mammoth/mammoth.browser.js')
      const resultado = await mammoth.convertToHtml({ arrayBuffer: await blob.arrayBuffer() })
      htmlDocx.value = resultado.value
    } else {
      tipo.value = 'otro'
    }
  } catch (e) {
    error.value = apiErrorMessage(e, 'No se pudo abrir el documento.')
  } finally {
    cargando.value = false
  }
}

watch(() => props.archivo?.id, () => cargarArchivo(props.archivo), { immediate: true })

onBeforeUnmount(limpiar)

async function descargar() {
  if (!props.archivo) return
  try {
    guardarArchivo(await store.descargarAvance(props.archivo.id), props.archivo.originalName)
  } catch (e) {
    toast.error('No se pudo descargar', { description: apiErrorMessage(e) })
  }
}

async function agregarObservacion() {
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
    })
    detalle.value = ''
    pagina.value = ''
    cita.value = ''
    bloqueante.value = true
  } finally {
    enviando.value = false
  }
}
</script>

<template>
  <div class="flex flex-col gap-4">
    <div class="flex flex-wrap items-center gap-2">
      <UiIcon name="file-text" :size="16" class="text-text-muted" />
      <span class="min-w-0 flex-1 truncate text-[13.5px] font-medium text-text">{{ nombre || 'Sin documento' }}</span>
      <UiBadge v-if="version" size="sm" tone="neutral">v{{ version }}</UiBadge>
      <UiButton
        v-if="archivo"
        variant="ghost"
        size="sm"
        icon="download"
        @click="descargar"
      >
        Descargar
      </UiButton>
    </div>

    <div v-if="cargando" class="grid place-items-center rounded-xl border border-border-subtle bg-surface-2 py-20">
      <UiSpinner />
    </div>

    <UiAlert v-else-if="error" tone="danger" icon="alert-triangle" title="No se pudo mostrar el documento">
      {{ error }}
    </UiAlert>

    <div
      v-else-if="!archivo"
      class="grid place-items-center rounded-xl border border-dashed border-border-subtle bg-surface-2 py-16 text-center"
    >
      <div class="flex flex-col items-center gap-2 text-text-subtle">
        <UiIcon name="file-text" :size="28" />
        <p class="text-[13px]">Selecciona una versión para verla aquí.</p>
      </div>
    </div>

    <template v-else>
      <iframe
        v-if="tipo === 'pdf'"
        :src="urlPdf"
        title="Visor del documento"
        class="h-[70vh] w-full rounded-xl border border-border-subtle bg-white"
      />

      <div
        v-else-if="tipo === 'docx'"
        class="docx-preview h-[70vh] overflow-auto rounded-xl border border-border-subtle bg-white p-8 text-[13px] leading-relaxed text-neutral-900"
        v-html="htmlDocx"
      />

      <UiAlert v-else tone="info" icon="download" title="Vista previa no disponible">
        Este formato no se puede mostrar en el navegador. Descárgalo para revisarlo.
      </UiAlert>

      <form
        v-if="puedeObservar && archivo"
        class="flex flex-col gap-3 rounded-xl border border-border-subtle bg-surface-2 p-4"
        @submit.prevent="agregarObservacion"
      >
        <p class="text-[13px] font-semibold text-text">Nueva observación</p>
        <UiTextarea
          v-model="detalle"
          label="Observación"
          hint="Indica qué debe corregirse. Si indicas página o cita, quedará anclada al documento."
          :rows="3"
          :maxlength="1000"
          required
        />
        <div class="grid gap-3 sm:grid-cols-2">
          <UiInput v-model="pagina" type="number" min="1" label="Página" hint="Opcional" />
          <UiInput v-model="cita" label="Texto citado" hint="Opcional" :maxlength="1000" />
        </div>
        <div class="flex flex-wrap items-center justify-between gap-3">
          <UiCheckbox v-model="bloqueante" label="Bloqueante (impide aprobar la etapa)" />
          <UiButton type="submit" size="sm" icon="message-square" :disabled="detalle.trim().length < 3" :loading="enviando">
            Agregar observación
          </UiButton>
        </div>
      </form>
    </template>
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
</style>
