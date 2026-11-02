<script setup lang="ts">
import { ref, watch } from 'vue'
import { useAsesorStore, type Asignacion } from '@/stores/asesor'
import { UiAvatar, UiButton, UiIcon, UiModal, UiTextarea, formatDateTime, useToast } from '@/ui'

const props = defineProps<{ asignacion: Asignacion | null }>()
const open = defineModel<boolean>('open', { required: true })

const store = useAsesorStore()
const toast = useToast()
const detalle = ref('')

watch(open, (v) => {
  if (v) detalle.value = ''
})

function aprobar() {
  if (!props.asignacion) return
  store.aprobar(props.asignacion)
  toast.success('Entrega aprobada', { description: props.asignacion.tarea.titulo, icon: 'check-circle' })
  open.value = false
}

function observar() {
  if (!props.asignacion || !detalle.value.trim()) return
  store.observar(props.asignacion, detalle.value.trim())
  toast.success('Observación enviada', { description: 'El estudiante verá tu comentario.', icon: 'message-square' })
  open.value = false
}

function descargar() {
  toast.info('Descarga', { description: 'Se habilitará al conectar el backend.', icon: 'info' })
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
      <UiButton variant="soft" icon="message-square" :disabled="!detalle.trim()" @click="observar">Observar</UiButton>
      <UiButton variant="success" icon="check" @click="aprobar">Aprobar</UiButton>
    </template>
  </UiModal>
</template>
