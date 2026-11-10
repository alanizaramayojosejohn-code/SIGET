<script setup lang="ts">
import UiBreadcrumb from './UiBreadcrumb.vue'
import UiIcon from './UiIcon.vue'
import type { IconName } from './icons'
import type { Crumb } from './types'
import { cn } from './utils'

withDefaults(
  defineProps<{
    title: string
    description?: string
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
        <span v-if="icon" class="group/icon relative shrink-0">
          <!-- Resplandor de marca detrás del icono -->
          <span
            aria-hidden="true"
            class="absolute inset-0 rounded-2xl bg-brand-gradient opacity-40 blur-md transition-opacity duration-500 group-hover/icon:opacity-70"
          />
          <span
            class="relative grid size-11 place-items-center rounded-2xl bg-brand-gradient text-white shadow-sm ring-1 ring-inset ring-white/15 transition-transform duration-300 ease-[var(--ease-premium)] group-hover/icon:-rotate-3 group-hover/icon:scale-105"
          >
            <UiIcon :name="icon" :size="20" />
          </span>
        </span>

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
