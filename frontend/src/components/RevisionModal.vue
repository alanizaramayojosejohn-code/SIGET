<script setup lang="ts">
import { ref, watch } from 'vue'
import { apiErrorMessage } from '@/lib/api'
import { backendEnabled } from '@/lib/config'
import { abrirArchivo } from '@/lib/tesis-api'
import { useAsesorStore, type Asignacion } from '@/stores/asesor'
import { UiAvatar, UiButton, UiIcon, UiModal, UiTextarea, formatDateTime, useToast } from '@/ui'

const props = defineProps<{ asignacion: Asignacion | null }>()
const open = defineModel<boolean>('open', { required: true })

const store = useAsesorStore()
const toast = useToast()
const detalle = ref('')
const enviando = ref(false)

watch(open, (v) => {
  if (v) detalle.value = ''
})

async function aprobar() {
  if (!props.asignacion || enviando.value) return
  enviando.value = true
  try {
    await store.aprobar(props.asignacion)
    toast.success('Entrega aprobada', { description: props.asignacion.tarea.titulo, icon: 'check-circle' })
    open.value = false
  } catch (error) {
    toast.error('No se pudo aprobar', { description: apiErrorMessage(error) })
  } finally {
    enviando.value = false
  }
}

async function observar() {
  if (!props.asignacion || !detalle.value.trim() || enviando.value) return
  enviando.value = true
  try {
    await store.observar(props.asignacion, detalle.value.trim())
    toast.success('Observación enviada', { description: 'El estudiante verá tu comentario.', icon: 'message-square' })
    open.value = false
  } catch (error) {
    toast.error('No se pudo enviar', { description: apiErrorMessage(error) })
  } finally {
    enviando.value = false
  }
}

async function descargar() {
  const entrega = props.asignacion ? store.ultimaEntrega(props.asignacion.tarea) : undefined
  if (!props.asignacion || !entrega) return
  if (!backendEnabled) {
    toast.info('Descarga', { description: 'En la demo los archivos son solo de ejemplo.', icon: 'info' })
    return
  }
  try {
    const blob = await store.descargarEntrega(props.asignacion.tarea.id, entrega.id)
    const url = URL.createObjectURL(blob)
    const enlace = document.createElement('a')
    enlace.href = url
    enlace.download = entrega.archivo
    enlace.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 60_000)
  } catch (error) {
    toast.error('No se pudo descargar', { description: apiErrorMessage(error) })
  }
}

/** Muestra la entrega en una pestaña nueva si es PDF o imagen; si no, la descarga. */
async function ver() {
  const entrega = props.asignacion ? store.ultimaEntrega(props.asignacion.tarea) : undefined
  if (!props.asignacion || !entrega) return
  if (!backendEnabled) {
    toast.info('Vista no disponible', { description: 'En la demo los archivos son solo de ejemplo.', icon: 'info' })
    return
  }
  try {
    const blob = await store.descargarEntrega(props.asignacion.tarea.id, entrega.id)
    const resultado = abrirArchivo(blob, entrega.archivo)
    if (resultado === 'descargado') {
      toast.info('Se descargó el archivo', { description: 'Este tipo de archivo no se puede mostrar en el navegador.' })
    } else if (resultado === 'bloqueado') {
      toast.warning('No se pudo abrir', {
        description: 'El navegador bloqueó la pestaña nueva. Permite las ventanas emergentes para este sitio.',
      })
    }
  } catch (error) {
    toast.error('No se pudo abrir', { description: apiErrorMessage(error) })
  }
}
</script>

<template>
  <UiModal v-model:open="open" title="Revisar entrega" :description="asignacion?.tarea.titulo" icon="file-check" size="md">
    <div v-if="asignacion" class="flex flex-col gap-5">
      <div class="flex items-center gap-3">
        <UiAvatar :name="store.estudiantePorId(asignacion.estudianteId)?.nombre" size="sm" />
        <p class="min-w-0 truncate text-[13.5px] font-medium text-text">
          {{ store.estudiantePorId(asignacion.estudianteId)?.nombre }}
        </p>
      </div>

      <div class="flex items-center gap-3 rounded-xl border border-border bg-surface-2 p-3">
        <span class="grid size-10 shrink-0 place-items-center rounded-lg bg-surface-3 text-text-muted">
          <UiIcon name="file-text" :size="17" />
        </span>
        <div class="min-w-0 flex-1">
          <p class="truncate text-[13.5px] font-medium text-text">{{ store.ultimaEntrega(asignacion.tarea)?.archivo }}</p>
          <p class="text-[12px] text-text-subtle">{{ formatDateTime(store.ultimaEntrega(asignacion.tarea)?.at) }}</p>
        </div>
        <UiButton variant="secondary" size="sm" icon="eye" @click="ver">Ver</UiButton>
        <UiButton variant="secondary" size="sm" icon="download" @click="descargar">Descargar</UiButton>
      </div>

      <p v-if="store.ultimaEntrega(asignacion.tarea)?.comentario" class="text-[13px] text-text-muted">
        “{{ store.ultimaEntrega(asignacion.tarea)?.comentario }}”
      </p>

      <UiTextarea
        v-model="detalle"
        label="Observación"
        :rows="3"
        hint="Obligatoria solo si vas a observar la entrega."
        placeholder="Qué debe corregir el estudiante…"
      />
    </div>

    <template #footer>
      <UiButton variant="ghost" @click="open = false">Cancelar</UiButton>
      <UiButton variant="soft" icon="message-square" :disabled="!detalle.trim()" :loading="enviando" @click="observar">Observar</UiButton>
      <UiButton variant="success" icon="check" :loading="enviando" @click="aprobar">Aprobar</UiButton>
    </template>
  </UiModal>
</template>
