<script setup lang="ts">
import UiIcon from './UiIcon.vue'
import type { TabItem } from './types'
import { cn } from './utils'

withDefaults(
  defineProps<{
    items: TabItem[]
    variant?: 'underline' | 'pills' | 'segmented'
    size?: 'sm' | 'md'
    /** Ocupa todo el ancho repartiendo las pestañas */
    fill?: boolean
  }>(),
  { variant: 'underline', size: 'md' },
)

const model = defineModel<string>({ required: true })
</script>

<template>
  <div
    role="tablist"
    :class="
      cn(
        'no-scrollbar flex overflow-x-auto',
        variant === 'underline' && 'gap-1 border-b border-border',
        variant === 'pills' && 'gap-1.5',
        variant === 'segmented' &&
          'gap-1 rounded-xl border border-border bg-surface-2 p-1',
        fill && 'w-full',
      )
    "
  >
    <button
      v-for="tab in items"
      :key="tab.value"
      type="button"
      role="tab"
      :aria-selected="model === tab.value"
      :disabled="tab.disabled"
      :class="
        cn(
          'relative inline-flex shrink-0 items-center gap-2 font-medium whitespace-nowrap transition-colors duration-150',
          'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
          'disabled:pointer-events-none disabled:opacity-45',
          size === 'sm' ? 'text-[13px]' : 'text-sm',
          fill && 'flex-1 justify-center',

          variant === 'underline' && [
            size === 'sm' ? 'h-9 px-3' : 'h-11 px-3.5',
            '-mb-px border-b-2 rounded-t-md',
            model === tab.value
              ? 'border-accent text-text'
              : 'border-transparent text-text-muted hover:border-border-strong hover:text-text',
          ],

          variant === 'pills' && [
            size === 'sm' ? 'h-8 rounded-lg px-3' : 'h-9.5 rounded-lg px-3.5',
            model === tab.value
              ? 'bg-primary text-primary-fg shadow-sm'
              : 'text-text-muted hover:bg-surface-3 hover:text-text',
          ],

          variant === 'segmented' && [
            size === 'sm' ? 'h-7.5 rounded-lg px-3' : 'h-9 rounded-lg px-3.5',
            model === tab.value
              ? 'bg-surface text-text shadow-xs ring-1 ring-border'
              : 'text-text-muted hover:text-text',
          ],
        )
      "
      @click="model = tab.value"
    >
      <UiIcon v-if="tab.icon" :name="tab.icon" :size="size === 'sm' ? 14 : 16" />
      {{ tab.label }}
      <span
        v-if="tab.count !== undefined"
        :class="
          cn(
            'ml-0.5 inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[11px] font-semibold tabular-nums',
            model === tab.value && variant === 'pills'
              ? 'bg-white/20 text-primary-fg'
              : 'bg-surface-3 text-text-muted',
          )
        "
      >
        {{ tab.count }}
      </span>
    </button>
  </div>
</template>
