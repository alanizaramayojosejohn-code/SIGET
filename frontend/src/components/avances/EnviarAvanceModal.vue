<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { mensajeErrorApi } from '@/lib/mensajeErrorApi'
import { documentoEtapaLabel } from '@/models/documento.model'
import { useDocumentosStore } from '@/stores/documentos'
import { useEstudianteStore } from '@/stores/estudiante'
import { UiAlert, UiButton, UiFileDrop, UiModal, UiSelect, UiTextarea, useToast } from '@/ui'

const open = defineModel<boolean>('open', { default: false })
const props = defineProps<{ tareaInicial?: string | null }>()
const emit = defineEmits<{ enviado: [] }>()

const store = useEstudianteStore()
const docs = useDocumentosStore()
const toast = useToast()

/** El avance cae en la etapa vigente: el proyecto si ya está abierto; si no, el perfil. */
const etapa = computed(() => docs.etapaActiva)
const documento = computed(() => (etapa.value ? docs.documentoDe(etapa.value) : null))
const cerrada = computed(() => !documento.value || documento.value.estado === 'aprobado_jurado')

const archivos = ref<File[]>([])
const comentario = ref('')
const tareaId = ref<string | null>('')
const enviando = ref(false)

/** Entregas programadas que aún esperan un avance. */
const opcionesTarea = computed(() => [
  { value: '', label: 'Avance libre (sin entrega asociada)' },
  ...store.pendientes.map((t) => ({ value: t.id, label: t.titulo })),
])

watch(open, (abierto) => {
  if (!abierto) return
  archivos.value = []
  comentario.value = ''
  tareaId.value = props.tareaInicial ?? ''
})

async function enviar() {
  if (!store.tesis || !etapa.value || !archivos.value.length || enviando.value) return
  enviando.value = true
  try {
    const avance = await docs.subir(
      store.tesis.id,
      etapa.value,
      archivos.value[0],
      comentario.value.trim(),
      tareaId.value || undefined,
    )
    if (tareaId.value) await store.cargarTareas()
    toast.success('Avance enviado', { description: `Versión ${avance.version} registrada.`, icon: 'check-circle' })
    open.value = false
    emit('enviado')
  } catch (error) {
    toast.error('No se pudo enviar el avance', { description: mensajeErrorApi(error) })
  } finally {
    enviando.value = false
  }
}
</script>

<template>
  <UiModal
    v-model:open="open"
    title="Enviar avance"
    :description="etapa ? `Se guarda como avance de tu ${documentoEtapaLabel[etapa].toLowerCase()}.` : undefined"
    icon="upload"
  >
    <UiAlert v-if="cerrada" tone="info" icon="lock" title="Aún no puedes enviar avances">
      Tu tema debe estar aprobado, y la etapa no puede estar ya aprobada por los tribunales.
    </UiAlert>

    <div v-else class="flex flex-col gap-4">
      <UiFileDrop
        v-model="archivos"
        label="Documento (PDF o DOCX)"
        accept=".pdf,.docx"
        required
        @reject="(motivo: string) => toast.error('Archivo no válido', { description: motivo })"
      />
      <UiSelect
        v-model="tareaId"
        label="Responde a"
        hint="Elige una entrega programada o deja el avance como libre."
        :options="opcionesTarea"
      />
      <UiTextarea
        v-model="comentario"
        label="Comentario para tu tutor"
        hint="Opcional: qué cambió respecto a la versión anterior."
        :rows="3"
        :maxlength="1000"
      />
    </div>

    <template #footer>
      <UiButton variant="ghost" @click="open = false">Cancelar</UiButton>
      <UiButton icon="send" :disabled="cerrada || !archivos.length" :loading="enviando" @click="enviar">
        Enviar avance
      </UiButton>
    </template>
  </UiModal>
</template>
