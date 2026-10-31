<script setup lang="ts">
import UiIcon from './UiIcon.vue'
import type { DescriptionItem } from './types'
import { cn } from './utils'

withDefaults(
  defineProps<{
    items: DescriptionItem[]
    columns?: 1 | 2 | 3
    /** Separadores entre filas */
    divided?: boolean
  }>(),
  { columns: 2 },
)

const cols = { 1: 'grid-cols-1', 2: 'sm:grid-cols-2', 3: 'sm:grid-cols-3' }
</script>

<template>
  <dl :class="cn('grid gap-x-6 gap-y-4', cols[columns], divided && 'gap-y-0')">
    <div
      v-for="item in items"
      :key="item.key"
      :class="
        cn(
          'min-w-0',
          item.full && 'sm:col-span-full',
          divided && 'border-b border-border-subtle py-3 last:border-0',
        )
      "
    >
      <dt class="flex items-center gap-1.5 text-[11.5px] font-medium tracking-wide text-text-subtle uppercase">
        <UiIcon v-if="item.icon" :name="item.icon" :size="12" />
        {{ item.label }}
      </dt>
      <dd class="mt-1 text-[13.5px] leading-relaxed break-words text-text">
        <slot :name="item.key" :item="item">
          {{ item.value ?? '—' }}
        </slot>
      </dd>
    </div>
  </dl>
</template>
