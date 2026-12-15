<script setup lang="ts">
import { useCambiarAsesor } from '@/composables/admin/useCambiarAsesor'
import { UiAlert, UiButton, UiModal, UiSelect } from '@/ui'

const props = defineProps<{
  tesisId: string
  codigo: string
  /** Asesor actual (id si se conoce; el nombre sirve de respaldo en los listados). */
  asesorId?: string | null
  asesorNombre?: string | null
}>()
const emit = defineEmits<{ done: [] }>()
const open = defineModel<boolean>('open', { default: false })

const { opciones, nuevo, elegido, cargando, guardando, guardar } = useCambiarAsesor(
  open,
  () => props,
  () => emit('done'),
)
</script>

<template>
  <UiModal
    v-model:open="open"
    title="Cambiar asesor"
    :description="`${codigo}${asesorNombre ? ` · asesor actual: ${asesorNombre}` : ''}`"
    icon="repeat"
    size="md"
  >
    <div class="flex flex-col gap-4">
      <UiSelect
        v-model="elegido"
        label="Nuevo asesor"
        required
        :options="opciones"
        :disabled="cargando"
        placeholder="Selecciona un docente"
      />
      <UiAlert v-if="nuevo" tone="info" icon="info">
        Quedará con {{ nuevo.carga + 1 }} de {{ nuevo.capacidad }} tesis. El asesor anterior libera su cupo.
      </UiAlert>
    </div>
    <template #footer>
      <UiButton variant="ghost" @click="open = false">Cancelar</UiButton>
      <UiButton icon="repeat" :loading="guardando" :disabled="!nuevo" @click="guardar">Cambiar asesor</UiButton>
    </template>
  </UiModal>
</template>
