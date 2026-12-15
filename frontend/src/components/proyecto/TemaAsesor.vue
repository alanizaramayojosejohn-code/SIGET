<script setup lang="ts">
import { toRef } from 'vue'
import { useTemaAsesor } from '@/composables/useTemaAsesor'
import { modalidadLabel } from '@/models/tesis.mapper'
import { UiAlert, UiBadge, UiButton, UiCard, UiDescriptionList, UiSpinner, UiTextarea } from '@/ui'

/** Tema del estudiante visto por su asesor: lo aprueba (habilita el perfil) u observa. */
const props = defineProps<{ tesisId: string }>()
const emit = defineEmits<{ cambio: [] }>()

const { tesis, cargando, comentario, enviando, decidir } = useTemaAsesor(toRef(props, 'tesisId'), () => emit('cambio'))
</script>

<template>
  <div v-if="cargando" class="grid place-items-center py-16"><UiSpinner /></div>
  <UiCard v-else-if="tesis" title="Tema propuesto" icon="book-open">
    <template #actions>
      <UiBadge v-if="tesis.estado === 'propuesta'" tone="info" icon="clock">Esperando tu decisión</UiBadge>
      <UiBadge v-else-if="tesis.estado === 'observada'" tone="warning" icon="alert-triangle">Observado</UiBadge>
      <UiBadge v-else tone="success" icon="check-circle">Aprobado</UiBadge>
    </template>

    <h2 class="text-[16px] font-semibold text-text">{{ tesis.titulo }}</h2>
    <p class="mt-1.5 whitespace-pre-line text-[13.5px] text-text-muted">{{ tesis.descripcion }}</p>
    <UiDescriptionList
      class="mt-4"
      :items="[
        { key: 'linea', label: 'Línea', value: tesis.linea },
        { key: 'modalidad', label: 'Modalidad', value: modalidadLabel[tesis.modalidad] },
        { key: 'periodo', label: 'Periodo', value: tesis.periodo },
      ]"
    />

    <UiAlert v-if="tesis.estado === 'observada'" tone="warning" icon="message-square" class="mt-4" title="Tu observación">
      {{ tesis.observacionTema }}
      <span class="mt-1 block text-[12px] opacity-80">El estudiante la verá, corregirá el tema y volverá a enviarlo.</span>
    </UiAlert>

    <div v-if="tesis.estado === 'propuesta'" class="mt-4 flex flex-col gap-3">
      <UiTextarea
        v-model="comentario"
        label="Comentario"
        hint="Obligatorio si lo observas: indica qué debe corregir."
        :rows="3"
        :maxlength="1000"
      />
      <div class="flex flex-wrap gap-2">
        <UiButton icon="check" :loading="enviando" @click="decidir('aprobado')">Aprobar tema</UiButton>
        <UiButton variant="secondary" icon="message-square" :loading="enviando" @click="decidir('observado')">
          Observar
        </UiButton>
      </div>
    </div>
  </UiCard>
</template>
