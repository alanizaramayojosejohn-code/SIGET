<script setup lang="ts">
import { computed } from 'vue'
import { cn, initials } from './utils'

type Size = 'xs' | 'sm' | 'md' | 'lg' | 'xl'

const props = withDefaults(
  defineProps<{
    name?: string
    src?: string
    size?: Size
    /** Punto de estado en la esquina inferior */
    status?: 'online' | 'busy' | 'offline'
    /** Anillo decorativo alrededor del avatar */
    ring?: boolean
    square?: boolean
  }>(),
  { size: 'md' },
)

const sizes: Record<Size, string> = {
  xs: 'size-6 text-[10px]',
  sm: 'size-8 text-[11px]',
  md: 'size-9.5 text-[13px]',
  lg: 'size-12 text-[15px]',
  xl: 'size-16 text-xl',
}

const statusColors = {
  online: 'bg-success',
  busy: 'bg-warning',
  offline: 'bg-text-subtle',
}

/** Color estable derivado del nombre, dentro de la paleta institucional */
const palette = [
  'bg-navy-100 text-navy-800 dark:bg-navy-500/20 dark:text-navy-100',
  'bg-steel-100 text-steel-800 dark:bg-steel-500/20 dark:text-steel-100',
  'bg-crimson-100 text-crimson-800 dark:bg-crimson-500/18 dark:text-crimson-200',
  'bg-teal-100 text-teal-800 dark:bg-teal-500/18 dark:text-teal-200',
  'bg-violet-100 text-violet-800 dark:bg-violet-500/18 dark:text-violet-200',
  'bg-amber-100 text-amber-800 dark:bg-amber-500/18 dark:text-amber-200',
]

const tone = computed(() => {
  const key = props.name ?? ''
  let hash = 0
  for (let i = 0; i < key.length; i++) hash = (hash * 31 + key.charCodeAt(i)) >>> 0
  return palette[hash % palette.length]
})
</script>

<template>
  <span class="relative inline-flex shrink-0">
    <img
      v-if="src"
      :src="src"
      :alt="name ?? 'Avatar'"
      :class="
        cn(
          'object-cover',
          square ? 'rounded-xl' : 'rounded-full',
          sizes[size],
          ring && 'ring-2 ring-surface ring-offset-1 ring-offset-border',
        )
      "
    />
    <span
      v-else
      :title="name"
      :class="
        cn(
          'inline-flex items-center justify-center font-semibold tracking-tight select-none',
          square ? 'rounded-xl' : 'rounded-full',
          sizes[size],
          tone,
          ring && 'ring-2 ring-surface',
        )
      "
    >
      {{ initials(name) }}
    </span>

    <span
      v-if="status"
      :class="
        cn(
          'absolute right-0 bottom-0 rounded-full ring-2 ring-surface',
          size === 'xs' || size === 'sm' ? 'size-2' : 'size-2.5',
          statusColors[status],
        )
      "
    />
  </span>
</template>
