<script setup lang="ts">
import { storeToRefs } from 'pinia'
import { useEstudianteStore } from '@/stores/estudiante'
import { UiAvatar, UiBadge, UiButton, UiCard, UiEmptyState, UiIcon, UiPageHeader } from '@/ui'

const store = useEstudianteStore()
const { tutores } = storeToRefs(store)

function resumen(tutorId: string) {
  const tareas = store.tareasDeTutor(tutorId)
  return {
    pendientes: tareas.filter((t) => t.estado === 'pendiente' || t.estado === 'observado').length,
    observaciones: store.observacionesDeTutor(tutorId).filter((o) => !o.resuelta).length,
  }
}
</script>

<template>
  <div class="flex flex-col gap-5 sm:gap-6">
    <UiPageHeader
      title="Mis tutores"
      description="Entra al panel de cada tutor para hacer entregas y ver sus observaciones."
      icon="users"
    />

    <UiEmptyState
      v-if="!tutores.length"
      icon="users"
      title="Sin tutores asignados"
      description="Cuando la coordinación te asigne un tutor, aparecerá aquí."
      bordered
    />

    <ul v-else class="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
      <li v-for="tutor in tutores" :key="tutor.id" class="min-w-0">
        <UiCard class="h-full">
          <div class="flex items-center gap-3">
            <UiAvatar :name="tutor.nombre" size="lg" />
            <div class="min-w-0">
              <p class="truncate text-[15px] font-semibold text-text">{{ tutor.nombre }}</p>
              <UiBadge tone="primary" size="sm" class="mt-1">{{ tutor.cargo }}</UiBadge>
            </div>
          </div>

          <p class="mt-4 flex items-center gap-2 text-[12.5px] text-text-muted">
            <UiIcon name="tag" :size="14" />{{ tutor.area }}
          </p>
          <p class="mt-1.5 flex items-center gap-2 truncate text-[12.5px] text-text-muted">
            <UiIcon name="mail" :size="14" /><span class="truncate">{{ tutor.email }}</span>
          </p>

          <div class="mt-4 grid grid-cols-2 gap-2.5">
            <div class="rounded-xl bg-surface-2 p-3">
              <p class="text-[20px] leading-none font-bold text-text">{{ resumen(tutor.id).pendientes }}</p>
              <p class="mt-1 text-[11.5px] text-text-subtle">Tareas pendientes</p>
            </div>
            <div class="rounded-xl bg-surface-2 p-3">
              <p class="text-[20px] leading-none font-bold text-text">{{ resumen(tutor.id).observaciones }}</p>
              <p class="mt-1 text-[11.5px] text-text-subtle">Observaciones</p>
            </div>
          </div>

          <template #footer>
            <UiButton :to="`/tutores/${tutor.id}`" icon="arrow-right" size="md" block>
              Abrir panel
            </UiButton>
          </template>
        </UiCard>
      </li>
    </ul>
  </div>
</template>
