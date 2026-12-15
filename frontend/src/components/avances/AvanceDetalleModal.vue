<script setup lang="ts">
import { computed, ref } from 'vue'
import DocumentoObservaciones from '@/components/avances/DocumentoObservaciones.vue'
import ChecklistPerfilResumen from '@/components/proyecto/ChecklistPerfilResumen.vue'
import DocumentoViewer from '@/components/DocumentoViewer.vue'
import type { AvanceApi, DictamenApi } from '@/models/documento.model'
import { UiBadge, UiCard, UiModal, formatBytes, formatDateTime } from '@/ui'

const open = defineModel<boolean>('open', { default: false })

const props = defineProps<{
  avance: AvanceApi | null
  titulo?: string
  descripcion?: string
  /** Votos del tribunal sobre esta versión, si es un envío formal. */
  votos?: DictamenApi[]
  /** Estado del envío formal (perfil/proyecto); en un avance común no se pasa. */
  resultado?: 'pendiente' | 'aprobado' | 'observado' | null
  observacionesDe?: string
}>()

const observaciones = computed(() => props.avance?.observaciones ?? [])

const foco = ref<{ id: string; n: number } | null>(null)
let activaciones = 0
const activar = (id: string) => (foco.value = { id, n: ++activaciones })
</script>

<template>
  <UiModal
    v-model:open="open"
    size="xl"
    icon="file-text"
    :title="titulo ?? avance?.nombreOriginal ?? 'Avance'"
    :description="descripcion ?? (avance ? `Versión ${avance.version} · ${formatBytes(avance.tamanoBytes)} · ${formatDateTime(avance.subidoEn)}` : undefined)"
  >
    <div v-if="avance" class="grid items-start gap-5 lg:grid-cols-5">
      <div class="h-[70vh] min-w-0 lg:col-span-3">
        <DocumentoViewer :archivo="avance" :puede-observar="false" :foco="foco" @activar="activar" />
      </div>

      <div class="flex min-w-0 flex-col gap-4 lg:col-span-2">
        <UiCard v-if="resultado !== undefined" title="Decisión del tribunal" icon="scale">
          <UiBadge v-if="resultado === 'aprobado'" tone="success" icon="check-circle">Aprobado</UiBadge>
          <UiBadge v-else-if="resultado === 'observado'" tone="warning" icon="alert-triangle">Observado</UiBadge>
          <UiBadge v-else tone="info" icon="clock">Pendiente de decisión</UiBadge>

          <ul v-if="votos?.length" class="mt-3 divide-y divide-border-subtle">
            <li v-for="v in votos" :key="v.id" class="flex flex-wrap items-start gap-2 py-2.5 first:pt-0 last:pb-0">
              <UiBadge :tone="v.decision === 'aprobado' ? 'success' : 'warning'" size="sm">
                {{ v.checklist ? (v.decision === 'aprobado' ? 'Tema aprobado' : 'Rechazado') : v.decision === 'aprobado' ? 'Aprueba' : 'Observa' }}
              </UiBadge>
              <span class="min-w-0 flex-1 text-[13px] text-text">
                {{ v.comentario || (v.checklist ? 'Formulario de evaluación' : 'Sin comentario') }}
              </span>
              <span class="text-[11px] text-text-subtle">{{ v.actor.nombre }}</span>
              <ChecklistPerfilResumen v-if="v.checklist" :checklist="v.checklist" class="w-full" />
            </li>
          </ul>
        </UiCard>

        <UiCard :title="observacionesDe ?? 'Observaciones del tutor'" icon="message-square">
          <p v-if="avance.comentario" class="mb-3 rounded-md bg-surface-3 px-2.5 py-2 text-[12.5px] text-text-muted">
            <span class="font-medium text-text">Tu comentario:</span> {{ avance.comentario }}
          </p>
          <DocumentoObservaciones
            :observaciones="observaciones"
            :activa="foco?.id"
            vacio="Todavía no hay observaciones sobre esta versión."
            @activar="activar"
          />
        </UiCard>
      </div>
    </div>
  </UiModal>
</template>
