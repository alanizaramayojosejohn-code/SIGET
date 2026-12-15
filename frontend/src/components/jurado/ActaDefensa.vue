<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useJuradoStore } from '@/stores/jurado'
import type { Sustentacion } from '@/models/jurado.model'
import { apiErrorMessage } from '@/lib/apiErrorMessage'
import { aDecimas, NOTA_APROBATORIA, NOTA_MAXIMA } from '@/lib/notas'
import { UiBadge, UiButton, UiInput, UiTextarea, useToast } from '@/ui'

const props = defineProps<{ sustentacion: Sustentacion }>()

const store = useJuradoStore()
const toast = useToast()

const nota = ref<string>('')
const observacion = ref('')
const guardando = ref(false)

// Al abrir otra acta (o al cerrarse la actual) se parte de lo que ya dice el servidor.
watch(
  () => props.sustentacion.id,
  () => {
    nota.value = props.sustentacion.acta.nota === null ? '' : String(props.sustentacion.acta.nota)
    observacion.value = props.sustentacion.acta.observacion
  },
  { immediate: true },
)

/** Nota escrita, válida (0–100, un decimal) o null. */
const notaValida = computed<number | null>(() => {
  const texto = nota.value.trim()
  if (texto === '') return null
  const n = Number(texto)
  if (Number.isNaN(n) || n < 0 || n > NOTA_MAXIMA || aDecimas(n) !== n) return null
  return n
})

const cerrada = computed(() => props.sustentacion.cerrada)
const notaMostrada = computed(() => (cerrada.value ? props.sustentacion.acta.nota : notaValida.value))
const resultado = computed(() => {
  const n = notaMostrada.value
  if (n === null) return null
  return n >= NOTA_APROBATORIA
    ? { label: 'Aprobado', tone: 'success' as const }
    : { label: 'Desaprobado', tone: 'danger' as const }
})

async function calificar() {
  if (notaValida.value === null || guardando.value) return
  guardando.value = true
  try {
    await store.calificarActa(props.sustentacion.id, notaValida.value, observacion.value)
    toast.success('Acta cerrada', {
      description: store.tesisPorId(props.sustentacion.tesisId)?.estudiante,
      icon: 'award',
    })
  } catch (error) {
    toast.error('No se pudo registrar la calificación', { description: apiErrorMessage(error), icon: 'x-circle' })
  } finally {
    guardando.value = false
  }
}
</script>

<template>
  <div class="flex flex-col gap-3">
    <p class="text-[11.5px] font-semibold tracking-wide text-text-subtle uppercase">Acta de la defensa</p>

    <div class="flex flex-col gap-2 rounded-xl border border-primary/30 bg-primary-soft/40 p-3">
      <div class="flex items-center justify-between gap-3">
        <span class="text-[12.5px] font-medium text-text">Calificación final del tribunal</span>
        <UiInput
          v-model="nota"
          type="number"
          :min="0"
          :max="NOTA_MAXIMA"
          :step="0.1"
          :placeholder="`0–${NOTA_MAXIMA}`"
          :disabled="cerrada"
          class="w-28 shrink-0"
        />
      </div>
      <UiTextarea
        v-model="observacion"
        :rows="2"
        :maxlength="500"
        placeholder="Observaciones de la defensa (opcional)"
        :disabled="cerrada"
      />
    </div>

    <div class="flex items-center justify-between rounded-xl bg-surface-2 px-3.5 py-3">
      <span class="text-[12.5px] text-text-muted">
        Nota final
        <template v-if="cerrada && sustentacion.acta.calificadoPor"> · la registró {{ sustentacion.acta.calificadoPor }}</template>
      </span>
      <span class="flex items-center gap-2">
        <UiBadge v-if="resultado" :tone="resultado.tone" size="sm">{{ resultado.label }}</UiBadge>
        <span class="text-[20px] font-bold text-text">{{ notaMostrada ?? '—' }}</span>
        <span class="text-[12px] text-text-subtle">/ {{ NOTA_MAXIMA }}</span>
      </span>
    </div>

    <p v-if="!cerrada" class="text-[11.5px] text-text-subtle">
      Al registrar la calificación el acta se cierra y ya no puede cambiarse. Se aprueba con {{ NOTA_APROBATORIA }} o más.
    </p>

    <UiButton
      v-if="!cerrada"
      icon="award"
      :loading="guardando"
      :disabled="notaValida === null"
      class="max-sm:w-full sm:self-end"
      @click="calificar"
    >
      Registrar y cerrar acta
    </UiButton>
  </div>
</template>
