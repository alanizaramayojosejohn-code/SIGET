<script setup lang="ts">
import { ref, watch } from 'vue'
import { useEstudianteStore, type Tarea } from '@/stores/estudiante'
import { UiButton, UiFileDrop, UiModal, UiTextarea, useToast } from '@/ui'

const props = defineProps<{ tarea: Tarea | null }>()
const open = defineModel<boolean>('open', { required: true })

const store = useEstudianteStore()
const toast = useToast()
const archivos = ref<File[]>([])
const comentario = ref('')

watch(open, (value) => {
  if (value) {
    archivos.value = []
    comentario.value = ''
  }
})

function enviar() {
  if (!props.tarea || !archivos.value.length) return
  store.entregar(props.tarea.id, archivos.value[0].name, comentario.value.trim())
  toast.success('Entrega enviada', { description: props.tarea.titulo, icon: 'check-circle' })
  open.value = false
}
</script>

<template>
  <UiModal v-model:open="open" title="Enviar entrega" :description="tarea?.titulo" icon="upload" size="md">
    <div class="flex flex-col gap-5">
      <UiFileDrop v-model="archivos" label="Archivo" accept=".pdf,.docx,.zip" required />
      <UiTextarea v-model="comentario" label="Comentario para tu tutor" hint="Opcional." :rows="3" />
    </div>

    <template #footer>
      <UiButton variant="ghost" @click="open = false">Cancelar</UiButton>
      <UiButton icon="send" :disabled="!archivos.length" @click="enviar">Enviar</UiButton>
    </template>
  </UiModal>
</template>
