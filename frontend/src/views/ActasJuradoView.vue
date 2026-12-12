<script setup lang="ts">
import { useJuradoStore } from '@/stores/jurado'
import type { Sustentacion } from '@/models/jurado.model'
import { apiErrorMessage } from '@/lib/apiErrorMessage'
import {
  UiAvatar,
  UiBadge,
  UiButton,
  UiCard,
  UiEmptyState,
  UiInput,
  UiPageHeader,
  UiTextarea,
  formatDate,
  useToast,
} from '@/ui'

const store = useJuradoStore()
const toast = useToast()

function onNota(s: Sustentacion, raw: string | number | null) {
  const texto = String(raw ?? '').trim()
  store.ponerNotaActa(s.id, texto === '' || Number.isNaN(Number(texto)) ? null : Number(texto))
}

function onObservacion(s: Sustentacion, raw: string | number | null) {
  store.ponerObservacionActa(s.id, String(raw ?? ''))
}

async function cerrar(s: Sustentacion) {
  try {
    await store.cerrarActa(s.id)
    toast.success('Acta cerrada', { description: store.tesisPorId(s.tesisId)?.estudiante, icon: 'award' })
  } catch (error) {
    toast.error('No se pudo cerrar el acta', { description: apiErrorMessage(error), icon: 'x-circle' })
  }
}

function resultado(nota: number) {
  return nota >= store.NOTA_APROBATORIA
    ? { label: 'Aprobado', tone: 'success' as const }
    : { label: 'Desaprobado', tone: 'danger' as const }
}
</script>

<template>
  <div class="flex flex-col gap-5 sm:gap-6">
    <UiPageHeader
      title="Actas"
      description="Registra tu nota de cada defensa realizada y cierra el acta cuando todo el jurado haya calificado."
      icon="award"
    />

    <ul v-if="store.actas.length" class="grid gap-4 md:grid-cols-2">
      <li v-for="s in store.actas" :key="s.id" class="min-w-0">
        <UiCard class="h-full">
          <div class="flex items-start justify-between gap-2">
            <div class="min-w-0">
              <h2 class="text-[15px] font-semibold text-text">{{ store.tesisPorId(s.tesisId)?.estudiante }}</h2>
              <p class="text-[12px] text-text-subtle">
                {{ store.tesisPorId(s.tesisId)?.codigo }} · {{ formatDate(s.at) }}
              </p>
            </div>
            <UiBadge :tone="s.cerrada ? 'success' : 'warning'" :icon="s.cerrada ? 'check-circle' : 'clock'" size="sm" class="shrink-0">
              {{ s.cerrada ? 'Cerrada' : 'Pendiente' }}
            </UiBadge>
          </div>

          <ul class="mt-4 flex flex-col gap-2">
            <li class="flex flex-col gap-2 rounded-xl border border-primary/30 bg-primary-soft/40 p-2.5">
              <div class="flex items-center justify-between gap-3">
                <span class="flex min-w-0 items-center gap-2.5">
                  <UiAvatar :name="store.yoNombre" size="xs" />
                  <span class="truncate text-[12.5px] font-medium text-text">Tu nota</span>
                </span>
                <UiInput
                  :model-value="s.acta.yo ?? ''"
                  type="number"
                  :min="0"
                  :max="20"
                  :step="0.5"
                  placeholder="0–20"
                  :disabled="s.cerrada"
                  class="w-24 shrink-0"
                  @update:model-value="onNota(s, $event)"
                />
              </div>
              <UiTextarea
                :model-value="s.acta.observacion"
                :rows="2"
                :maxlength="500"
                placeholder="Observaciones de la defensa (opcional)"
                :disabled="s.cerrada"
                @update:model-value="onObservacion(s, $event)"
              />
            </li>
            <li
              v-for="colega in s.colegas"
              :key="colega"
              class="flex items-center justify-between gap-3 rounded-xl border border-border bg-surface-2 p-2.5"
            >
              <span class="flex min-w-0 items-center gap-2.5">
                <UiAvatar :name="colega" size="xs" />
                <span class="truncate text-[12.5px] text-text">{{ colega }}</span>
              </span>
              <span class="shrink-0 text-[13px] font-semibold text-text">
                {{ s.acta.otros[colega] ?? '—' }}
              </span>
            </li>
          </ul>

          <div class="mt-4 flex items-center justify-between rounded-xl bg-surface-2 px-3.5 py-3">
            <span class="text-[12.5px] text-text-muted">Nota final del acta</span>
            <span class="flex items-center gap-2">
              <UiBadge v-if="store.notaActa(s) !== null" :tone="resultado(store.notaActa(s)!).tone" size="sm">
                {{ resultado(store.notaActa(s)!).label }}
              </UiBadge>
              <span class="text-[20px] font-bold text-text">{{ store.notaActa(s) ?? '—' }}</span>
            </span>
          </div>

          <template v-if="!s.cerrada" #footer>
            <UiButton icon="award" :disabled="store.notaActa(s) === null" class="max-sm:w-full" @click="cerrar(s)">
              Cerrar acta
            </UiButton>
          </template>
        </UiCard>
      </li>
    </ul>
    <UiEmptyState
      v-else
      bordered
      icon="award"
      title="Aún no hay actas"
      description="Aparecerán cuando se realice una defensa en la que participes."
    />
  </div>
</template>
