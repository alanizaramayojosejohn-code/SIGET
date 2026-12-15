<script setup lang="ts">
import { computed, ref } from 'vue'
import {
  CHECKLIST_PERFIL,
  itemsConObservacion,
  nombreItem,
  valorChecklistMeta,
  type ItemChecklistApi,
} from '@/models/checklist-perfil'
import { UiBadge, UiButton } from '@/ui'

const props = defineProps<{
  checklist: ItemChecklistApi[] | null | undefined
}>()

const completo = ref(false)

const observados = computed(() => itemsConObservacion(props.checklist))
const bien = computed(() => (props.checklist ?? []).filter((i) => i.valor === 'tiene'))
const orden = (id: string) => CHECKLIST_PERFIL.findIndex((c) => c.id === id)
</script>

<template>
  <div v-if="checklist?.length" class="flex flex-col gap-2">
    <p v-if="!observados.length" class="text-[12.5px] text-text-muted">
      Todos los componentes del perfil están completos.
    </p>

    <ul v-else class="flex flex-col gap-1.5">
      <li
        v-for="i in [...observados].sort((a, b) => orden(a.item) - orden(b.item))"
        :key="i.item"
        class="flex flex-wrap items-start gap-2 rounded-lg bg-surface-2 px-2.5 py-2"
      >
        <UiBadge :tone="valorChecklistMeta[i.valor].tono" size="sm" class="shrink-0">
          {{ valorChecklistMeta[i.valor].label }}
        </UiBadge>
        <span class="min-w-0 flex-1 text-[12.5px] text-text">
          <span class="font-medium">{{ nombreItem(i.item) }}</span>
          <span v-if="i.sugerencia" class="block text-text-muted">{{ i.sugerencia }}</span>
        </span>
      </li>
    </ul>

    <template v-if="bien.length">
      <UiButton
        variant="link"
        size="xs"
        :icon="completo ? 'chevron-up' : 'chevron-down'"
        class="self-start"
        @click="completo = !completo"
      >
        {{ completo ? 'Ocultar' : 'Ver' }} los {{ bien.length }} componentes completos
      </UiButton>
      <ul v-if="completo" class="flex flex-wrap gap-1.5">
        <li v-for="i in bien" :key="i.item">
          <UiBadge tone="success" size="sm">{{ nombreItem(i.item) }}</UiBadge>
        </li>
      </ul>
    </template>
  </div>
</template>
