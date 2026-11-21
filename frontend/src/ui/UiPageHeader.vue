<script setup lang="ts">
import UiBreadcrumb from './UiBreadcrumb.vue'
import type { IconName } from './icons'
import type { Crumb } from './types'
import { cn } from './utils'

withDefaults(
  defineProps<{
    title: string
    description?: string
    /** Obsoleto: la cabecera ya no muestra icono. Se conserva para compatibilidad. */
    icon?: IconName
    breadcrumbs?: Crumb[]
    /** Separador inferior */
    bordered?: boolean
  }>(),
  { bordered: true },
)
</script>

<template>
  <header :class="cn('flex flex-col gap-4', bordered && 'border-b border-border pb-5')">
    <UiBreadcrumb v-if="breadcrumbs?.length" :items="breadcrumbs" />

    <div class="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
      <div class="flex min-w-0 items-start gap-3.5">
        <div class="min-w-0">
          <h1 class="truncate font-display text-[22px] leading-tight font-bold text-text sm:text-2xl">
            {{ title }}
          </h1>
          <p v-if="description" class="mt-1 text-[13.5px] leading-relaxed text-text-muted">
            {{ description }}
          </p>
          <div v-if="$slots.meta" class="mt-2.5 flex flex-wrap items-center gap-2">
            <slot name="meta" />
          </div>
        </div>
      </div>

      <div v-if="$slots.actions" class="flex shrink-0 flex-wrap items-center gap-2">
        <slot name="actions" />
      </div>
    </div>
  </header>
</template>
